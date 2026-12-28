/**
 * Server-only verified NBA Career, Stint, Draft, Jersey, Trade, Lineup & Franchise Leader Dataset.
 * Strictly powers the 12 authentic NBA Trivia question types — ZERO NBA 2K ratings.
 */

export interface NbaStint {
  /** Modern franchise abbreviation (matching NBA_TRIVIA_FRANCHISES) */
  team: string;
  /** Season start year (e.g., 2010 = 2010–11 season) */
  start: number;
  /** Season end year (exclusive-safe inclusive end year, e.g., 2014 = ended 2013–14 season) */
  end: number;
  /** Primary jersey number worn during this stint */
  jersey: string;
  /** Approximate regular-season games played for this stint (used for "Who Played Longer?") */
  games: number;
  /** Display name override for historical identities (e.g., Seattle SuperSonics) */
  label?: string;
}

export interface NbaCareerPlayer {
  name: string;
  position: 'PG' | 'SG' | 'SF' | 'PF' | 'C';
  tier: 'EASY' | 'MEDIUM' | 'HARD';
  draftedBy: string | null;
  draftYear: number | null;
  draftPick: string;
  /** True only if retired and spent entire career with a single franchise (or franchise lineage). */
  oneTeamLifer: boolean;
  /** True if currently retired */
  retired: boolean;
  /** Total NBA seasons played */
  seasons: number;
  /** Chronological career stints */
  stints: readonly NbaStint[];
}

export interface NbaStartingFiveEntry {
  team: string;
  seasonLabel: string;
  year: number;
  note: string;
  starters: readonly [string, string, string, string, string];
  tier: 'EASY' | 'MEDIUM' | 'HARD';
}

export interface NbaTradeEntry {
  year: number;
  teamA: string;
  playerA: string;
  teamB: string;
  playerB: string;
  note: string;
  tier: 'EASY' | 'MEDIUM' | 'HARD';
}

export interface NbaFranchiseLeadersEntry {
  team: string;
  points: { player: string; value: string };
  rebounds: { player: string; value: string };
  assists: { player: string; value: string };
  games: { player: string; value: string };
}

/**
 * Historical franchise lineage aliases accepted when answering team-based questions.
 */
export const NBA_HISTORICAL_TEAM_ALIASES: Record<string, string[]> = {
  OKC: ['seattle supersonics', 'supersonics', 'sonics', 'sea'],
  BKN: ['new jersey nets', 'njn', 'nj nets', 'nets'],
  NOP: ['new orleans hornets', 'noh', 'nok', 'hornets'],
  MEM: ['vancouver grizzlies', 'van', 'grizzlies'],
  WAS: ['washington bullets', 'wsb', 'bullets'],
  CHA: ['charlotte bobcats', 'bobcats', 'chh'],
  SAC: ['kansas city kings', 'rochester royals', 'cincinnati royals'],
  LAC: ['san diego clippers', 'buffalo braves'],
  GSW: ['philadelphia warriors', 'san francisco warriors'],
  LAL: ['minneapolis lakers'],
  ATL: ['st louis hawks', 'milwaukee hawks'],
  PHI: ['syracuse nationals'],
  UTA: ['new orleans jazz'],
};

export const NBA_CAREER_PLAYERS: readonly NbaCareerPlayer[] = [
  // === TIER: EASY (All-Time Greats & Household Superstars) ===
  {
    name: 'LeBron James', position: 'SF', tier: 'EASY', draftedBy: 'CLE', draftYear: 2003, draftPick: '#1 overall', oneTeamLifer: false, retired: false, seasons: 23,
    stints: [
      { team: 'CLE', start: 2003, end: 2010, jersey: '23', games: 548 },
      { team: 'MIA', start: 2010, end: 2014, jersey: '6', games: 294 },
      { team: 'CLE', start: 2014, end: 2018, jersey: '23', games: 301 },
      { team: 'LAL', start: 2018, end: 2026, jersey: '23', games: 419 },
          { team: 'PHI', start: 2026, end: 2027, jersey: '23', games: 20 },
    ],
  },
  {
    name: 'Michael Jordan', position: 'SG', tier: 'EASY', draftedBy: 'CHI', draftYear: 1984, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'CHI', start: 1984, end: 1993, jersey: '23', games: 667 },
      { team: 'CHI', start: 1995, end: 1998, jersey: '23', games: 263 },
      { team: 'WAS', start: 2001, end: 2003, jersey: '23', games: 142 },
    ],
  },
  {
    name: 'Kobe Bryant', position: 'SG', tier: 'EASY', draftedBy: 'CHA', draftYear: 1996, draftPick: '#13 overall', oneTeamLifer: true, retired: true, seasons: 20,
    stints: [{ team: 'LAL', start: 1996, end: 2016, jersey: '24', games: 1346 }],
  },
  {
    name: 'Stephen Curry', position: 'PG', tier: 'EASY', draftedBy: 'GSW', draftYear: 2009, draftPick: '#7 overall', oneTeamLifer: true, retired: false, seasons: 17,
    stints: [{ team: 'GSW', start: 2009, end: 2026, jersey: '30', games: 1026 }],
  },
  {
    name: 'Kevin Durant', position: 'SF', tier: 'EASY', draftedBy: 'OKC', draftYear: 2007, draftPick: '#2 overall', oneTeamLifer: false, retired: false, seasons: 18,
    stints: [
      { team: 'OKC', start: 2007, end: 2016, jersey: '35', games: 641, label: 'Seattle SuperSonics / OKC Thunder' },
      { team: 'GSW', start: 2016, end: 2019, jersey: '35', games: 208 },
      { team: 'BKN', start: 2019, end: 2023, jersey: '7', games: 129 },
      { team: 'PHX', start: 2023, end: 2025, jersey: '35', games: 145 },
      { team: 'HOU', start: 2025, end: 2026, jersey: '7', games: 55 },
    ],
  },
  {
    name: 'Magic Johnson', position: 'PG', tier: 'EASY', draftedBy: 'LAL', draftYear: 1979, draftPick: '#1 overall', oneTeamLifer: true, retired: true, seasons: 13,
    stints: [{ team: 'LAL', start: 1979, end: 1996, jersey: '32', games: 906 }],
  },
  {
    name: 'Larry Bird', position: 'SF', tier: 'EASY', draftedBy: 'BOS', draftYear: 1978, draftPick: '#6 overall', oneTeamLifer: true, retired: true, seasons: 13,
    stints: [{ team: 'BOS', start: 1979, end: 1992, jersey: '33', games: 897 }],
  },
  {
    name: 'Tim Duncan', position: 'PF', tier: 'EASY', draftedBy: 'SAS', draftYear: 1997, draftPick: '#1 overall', oneTeamLifer: true, retired: true, seasons: 19,
    stints: [{ team: 'SAS', start: 1997, end: 2016, jersey: '21', games: 1392 }],
  },
  {
    name: 'Dirk Nowitzki', position: 'PF', tier: 'EASY', draftedBy: 'MIL', draftYear: 1998, draftPick: '#9 overall', oneTeamLifer: true, retired: true, seasons: 21,
    stints: [{ team: 'DAL', start: 1998, end: 2019, jersey: '41', games: 1522 }],
  },
  {
    name: "Shaquille O'Neal", position: 'C', tier: 'EASY', draftedBy: 'ORL', draftYear: 1992, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'ORL', start: 1992, end: 1996, jersey: '32', games: 295 },
      { team: 'LAL', start: 1996, end: 2004, jersey: '34', games: 514 },
      { team: 'MIA', start: 2004, end: 2008, jersey: '32', games: 205 },
      { team: 'PHX', start: 2008, end: 2009, jersey: '32', games: 103 },
      { team: 'CLE', start: 2009, end: 2010, jersey: '33', games: 53 },
      { team: 'BOS', start: 2010, end: 2011, jersey: '36', games: 37 },
    ],
  },
  {
    name: 'Kareem Abdul-Jabbar', position: 'C', tier: 'EASY', draftedBy: 'MIL', draftYear: 1969, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 20,
    stints: [
      { team: 'MIL', start: 1969, end: 1975, jersey: '33', games: 467 },
      { team: 'LAL', start: 1975, end: 1989, jersey: '33', games: 1093 },
    ],
  },
  {
    name: 'Hakeem Olajuwon', position: 'C', tier: 'EASY', draftedBy: 'HOU', draftYear: 1984, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'HOU', start: 1984, end: 2001, jersey: '34', games: 1177 },
      { team: 'TOR', start: 2001, end: 2002, jersey: '34', games: 61 },
    ],
  },
  {
    name: 'Giannis Antetokounmpo', position: 'PF', tier: 'EASY', draftedBy: 'MIL', draftYear: 2013, draftPick: '#15 overall', oneTeamLifer: false, retired: false, seasons: 13,
    stints: [
      { team: 'MIL', start: 2013, end: 2026, jersey: '34', games: 865 },
      { team: 'MIA', start: 2026, end: 2027, jersey: '34', games: 20 },
    ],
  },
  {
    name: 'Nikola Jokic', position: 'C', tier: 'EASY', draftedBy: 'DEN', draftYear: 2014, draftPick: '#41 overall', oneTeamLifer: true, retired: false, seasons: 11,
    stints: [{ team: 'DEN', start: 2015, end: 2026, jersey: '15', games: 760 }],
  },
  {
    name: 'Luka Doncic', position: 'PG', tier: 'EASY', draftedBy: 'ATL', draftYear: 2018, draftPick: '#3 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'DAL', start: 2018, end: 2025, jersey: '77', games: 422 },
      { team: 'LAL', start: 2025, end: 2026, jersey: '77', games: 75 },
    ],
  },
  {
    name: 'Shai Gilgeous-Alexander', position: 'PG', tier: 'EASY', draftedBy: 'CHA', draftYear: 2018, draftPick: '#11 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'LAC', start: 2018, end: 2019, jersey: '2', games: 82 },
      { team: 'OKC', start: 2019, end: 2026, jersey: '2', games: 430 },
    ],
  },
  {
    name: 'Victor Wembanyama', position: 'C', tier: 'EASY', draftedBy: 'SAS', draftYear: 2023, draftPick: '#1 overall', oneTeamLifer: true, retired: false, seasons: 3,
    stints: [{ team: 'SAS', start: 2023, end: 2026, jersey: '1', games: 165 }],
  },
  {
    name: 'Jayson Tatum', position: 'SF', tier: 'EASY', draftedBy: 'BOS', draftYear: 2017, draftPick: '#3 overall', oneTeamLifer: true, retired: false, seasons: 9,
    stints: [{ team: 'BOS', start: 2017, end: 2026, jersey: '0', games: 600 }],
  },
  {
    name: 'Jaylen Brown', position: 'SG', tier: 'EASY', draftedBy: 'BOS', draftYear: 2016, draftPick: '#3 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'BOS', start: 2016, end: 2026, jersey: '7', games: 650 },
      { team: 'PHI', start: 2026, end: 2027, jersey: '7', games: 20 },
    ],
  },
  {
    name: 'Joel Embiid', position: 'C', tier: 'EASY', draftedBy: 'PHI', draftYear: 2014, draftPick: '#3 overall', oneTeamLifer: true, retired: false, seasons: 10,
    stints: [{ team: 'PHI', start: 2016, end: 2026, jersey: '21', games: 470 }],
  },
  {
    name: 'Anthony Edwards', position: 'SG', tier: 'EASY', draftedBy: 'MIN', draftYear: 2020, draftPick: '#1 overall', oneTeamLifer: true, retired: false, seasons: 6,
    stints: [{ team: 'MIN', start: 2020, end: 2026, jersey: '5', games: 410 }],
  },
  {
    name: 'Devin Booker', position: 'SG', tier: 'EASY', draftedBy: 'PHX', draftYear: 2015, draftPick: '#13 overall', oneTeamLifer: true, retired: false, seasons: 11,
    stints: [{ team: 'PHX', start: 2015, end: 2026, jersey: '1', games: 700 }],
  },
  {
    name: 'Dwyane Wade', position: 'SG', tier: 'EASY', draftedBy: 'MIA', draftYear: 2003, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'MIA', start: 2003, end: 2016, jersey: '3', games: 855 },
      { team: 'CHI', start: 2016, end: 2017, jersey: '3', games: 60 },
      { team: 'CLE', start: 2017, end: 2018, jersey: '9', games: 46 },
      { team: 'MIA', start: 2018, end: 2019, jersey: '3', games: 93 },
    ],
  },
  {
    name: 'Kevin Garnett', position: 'PF', tier: 'EASY', draftedBy: 'MIN', draftYear: 1995, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 21,
    stints: [
      { team: 'MIN', start: 1995, end: 2007, jersey: '21', games: 927 },
      { team: 'BOS', start: 2007, end: 2013, jersey: '5', games: 396 },
      { team: 'BKN', start: 2013, end: 2015, jersey: '2', games: 96 },
      { team: 'MIN', start: 2015, end: 2016, jersey: '21', games: 43 },
    ],
  },
  {
    name: 'Allen Iverson', position: 'PG', tier: 'EASY', draftedBy: 'PHI', draftYear: 1996, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'PHI', start: 1996, end: 2006, jersey: '3', games: 682 },
      { team: 'DEN', start: 2006, end: 2008, jersey: '3', games: 135 },
      { team: 'DET', start: 2008, end: 2009, jersey: '1', games: 54 },
      { team: 'MEM', start: 2009, end: 2009, jersey: '3', games: 3 },
      { team: 'PHI', start: 2009, end: 2010, jersey: '3', games: 25 },
    ],
  },
  {
    name: 'James Harden', position: 'SG', tier: 'EASY', draftedBy: 'OKC', draftYear: 2009, draftPick: '#3 overall', oneTeamLifer: false, retired: false, seasons: 17,
    stints: [
      { team: 'OKC', start: 2009, end: 2012, jersey: '13', games: 220 },
      { team: 'HOU', start: 2012, end: 2021, jersey: '13', games: 621 },
      { team: 'BKN', start: 2021, end: 2022, jersey: '13', games: 80 },
      { team: 'PHI', start: 2022, end: 2023, jersey: '1', games: 79 },
      { team: 'LAC', start: 2023, end: 2026, jersey: '1', games: 190 },
          { team: 'CLE', start: 2026, end: 2027, jersey: '1', games: 25 },
    ],
  },
  {
    name: 'Russell Westbrook', position: 'PG', tier: 'EASY', draftedBy: 'OKC', draftYear: 2008, draftPick: '#4 overall', oneTeamLifer: false, retired: false, seasons: 18,
    stints: [
      { team: 'OKC', start: 2008, end: 2019, jersey: '0', games: 821 },
      { team: 'HOU', start: 2019, end: 2020, jersey: '0', games: 57 },
      { team: 'WAS', start: 2020, end: 2021, jersey: '4', games: 65 },
      { team: 'LAL', start: 2021, end: 2023, jersey: '0', games: 130 },
      { team: 'LAC', start: 2023, end: 2024, jersey: '0', games: 89 },
      { team: 'DEN', start: 2024, end: 2025, jersey: '4', games: 75 },
          { team: 'SAC', start: 2025, end: 2027, jersey: '4', games: 65 },
    ],
  },
  {
    name: 'Kyrie Irving', position: 'PG', tier: 'EASY', draftedBy: 'CLE', draftYear: 2011, draftPick: '#1 overall', oneTeamLifer: false, retired: false, seasons: 15,
    stints: [
      { team: 'CLE', start: 2011, end: 2017, jersey: '2', games: 381 },
      { team: 'BOS', start: 2017, end: 2019, jersey: '11', games: 127 },
      { team: 'BKN', start: 2019, end: 2023, jersey: '11', games: 143 },
      { team: 'DAL', start: 2023, end: 2026, jersey: '11', games: 140 },
    ],
  },
  {
    name: 'Kawhi Leonard', position: 'SF', tier: 'EASY', draftedBy: 'IND', draftYear: 2011, draftPick: '#15 overall', oneTeamLifer: false, retired: false, seasons: 15,
    stints: [
      { team: 'SAS', start: 2011, end: 2018, jersey: '2', games: 407 },
      { team: 'TOR', start: 2018, end: 2019, jersey: '2', games: 60 },
      { team: 'LAC', start: 2019, end: 2026, jersey: '2', games: 290 },
    ],
  },
  {
    name: 'Anthony Davis', position: 'PF', tier: 'EASY', draftedBy: 'NOP', draftYear: 2012, draftPick: '#1 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'NOP', start: 2012, end: 2019, jersey: '23', games: 466 },
      { team: 'LAL', start: 2019, end: 2025, jersey: '3', games: 312 },
      { team: 'DAL', start: 2025, end: 2026, jersey: '3', games: 45 },
          { team: 'WAS', start: 2026, end: 2027, jersey: '3', games: 20 },
    ],
  },
  {
    name: 'Chris Paul', position: 'PG', tier: 'EASY', draftedBy: 'NOP', draftYear: 2005, draftPick: '#4 overall', oneTeamLifer: false, retired: false, seasons: 21,
    stints: [
      { team: 'NOP', start: 2005, end: 2011, jersey: '3', games: 425, label: 'New Orleans Hornets' },
      { team: 'LAC', start: 2011, end: 2017, jersey: '3', games: 409 },
      { team: 'HOU', start: 2017, end: 2019, jersey: '3', games: 116 },
      { team: 'OKC', start: 2019, end: 2020, jersey: '3', games: 70 },
      { team: 'PHX', start: 2020, end: 2023, jersey: '3', games: 194 },
      { team: 'GSW', start: 2023, end: 2024, jersey: '3', games: 58 },
      { team: 'SAS', start: 2024, end: 2025, jersey: '3', games: 82 },
          { team: 'LAC', start: 2025, end: 2026, jersey: '3', games: 40 },
    ],
  },
  {
    name: 'Damian Lillard', position: 'PG', tier: 'EASY', draftedBy: 'POR', draftYear: 2012, draftPick: '#6 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'POR', start: 2012, end: 2023, jersey: '0', games: 769 },
      { team: 'MIL', start: 2023, end: 2025, jersey: '0', games: 131 },
          { team: 'POR', start: 2025, end: 2027, jersey: '0', games: 35 },
    ],
  },
  {
    name: 'Jimmy Butler', position: 'SF', tier: 'EASY', draftedBy: 'CHI', draftYear: 2011, draftPick: '#30 overall', oneTeamLifer: false, retired: false, seasons: 15,
    stints: [
      { team: 'CHI', start: 2011, end: 2017, jersey: '21', games: 399 },
      { team: 'MIN', start: 2017, end: 2018, jersey: '23', games: 69 },
      { team: 'PHI', start: 2018, end: 2019, jersey: '23', games: 55 },
      { team: 'MIA', start: 2019, end: 2025, jersey: '22', games: 316 },
      { team: 'GSW', start: 2025, end: 2026, jersey: '10', games: 65 },
    ],
  },
  {
    name: 'Klay Thompson', position: 'SG', tier: 'EASY', draftedBy: 'GSW', draftYear: 2011, draftPick: '#11 overall', oneTeamLifer: false, retired: false, seasons: 15,
    stints: [
      { team: 'GSW', start: 2011, end: 2024, jersey: '11', games: 793 },
      { team: 'DAL', start: 2024, end: 2026, jersey: '31', games: 115 },
    ],
  },
  {
    name: 'Draymond Green', position: 'PF', tier: 'EASY', draftedBy: 'GSW', draftYear: 2012, draftPick: '#35 overall', oneTeamLifer: true, retired: false, seasons: 14,
    stints: [{ team: 'GSW', start: 2012, end: 2026, jersey: '23', games: 900 }],
  },
  {
    name: 'Bill Russell', position: 'C', tier: 'EASY', draftedBy: 'ATL', draftYear: 1956, draftPick: '#2 overall', oneTeamLifer: true, retired: true, seasons: 13,
    stints: [{ team: 'BOS', start: 1956, end: 1969, jersey: '6', games: 963 }],
  },
  {
    name: 'Wilt Chamberlain', position: 'C', tier: 'EASY', draftedBy: 'GSW', draftYear: 1959, draftPick: 'Territorial', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'GSW', start: 1959, end: 1965, jersey: '13', games: 429, label: 'Philadelphia / SF Warriors' },
      { team: 'PHI', start: 1965, end: 1968, jersey: '13', games: 277 },
      { team: 'LAL', start: 1968, end: 1973, jersey: '13', games: 339 },
    ],
  },
  {
    name: 'John Stockton', position: 'PG', tier: 'EASY', draftedBy: 'UTA', draftYear: 1984, draftPick: '#16 overall', oneTeamLifer: true, retired: true, seasons: 19,
    stints: [{ team: 'UTA', start: 1984, end: 2003, jersey: '12', games: 1504 }],
  },
  {
    name: 'Karl Malone', position: 'PF', tier: 'EASY', draftedBy: 'UTA', draftYear: 1985, draftPick: '#13 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'UTA', start: 1985, end: 2003, jersey: '32', games: 1434 },
      { team: 'LAL', start: 2003, end: 2004, jersey: '11', games: 42 },
    ],
  },
  {
    name: 'Scottie Pippen', position: 'SF', tier: 'EASY', draftedBy: 'OKC', draftYear: 1987, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'CHI', start: 1987, end: 1998, jersey: '33', games: 833 },
      { team: 'HOU', start: 1998, end: 1999, jersey: '33', games: 50 },
      { team: 'POR', start: 1999, end: 2003, jersey: '33', games: 272 },
      { team: 'CHI', start: 2003, end: 2004, jersey: '33', games: 23 },
    ],
  },
  {
    name: 'Dennis Rodman', position: 'PF', tier: 'EASY', draftedBy: 'DET', draftYear: 1986, draftPick: '#27 overall', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'DET', start: 1986, end: 1993, jersey: '10', games: 549 },
      { team: 'SAS', start: 1993, end: 1995, jersey: '10', games: 128 },
      { team: 'CHI', start: 1995, end: 1998, jersey: '91', games: 199 },
      { team: 'LAL', start: 1999, end: 1999, jersey: '73', games: 23 },
      { team: 'DAL', start: 2000, end: 2000, jersey: '70', games: 12 },
    ],
  },
  {
    name: 'Charles Barkley', position: 'PF', tier: 'EASY', draftedBy: 'PHI', draftYear: 1984, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'PHI', start: 1984, end: 1992, jersey: '34', games: 610 },
      { team: 'PHX', start: 1992, end: 1996, jersey: '34', games: 280 },
      { team: 'HOU', start: 1996, end: 2000, jersey: '4', games: 183 },
    ],
  },
  {
    name: 'Carmelo Anthony', position: 'SF', tier: 'EASY', draftedBy: 'DEN', draftYear: 2003, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'DEN', start: 2003, end: 2011, jersey: '15', games: 564 },
      { team: 'NYK', start: 2011, end: 2017, jersey: '7', games: 412 },
      { team: 'OKC', start: 2017, end: 2018, jersey: '7', games: 78 },
      { team: 'HOU', start: 2018, end: 2019, jersey: '7', games: 10 },
      { team: 'POR', start: 2019, end: 2021, jersey: '00', games: 127 },
      { team: 'LAL', start: 2021, end: 2022, jersey: '7', games: 69 },
    ],
  },
  {
    name: 'Dwight Howard', position: 'C', tier: 'EASY', draftedBy: 'ORL', draftYear: 2004, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'ORL', start: 2004, end: 2012, jersey: '12', games: 621 },
      { team: 'LAL', start: 2012, end: 2013, jersey: '12', games: 76 },
      { team: 'HOU', start: 2013, end: 2016, jersey: '12', games: 183 },
      { team: 'ATL', start: 2016, end: 2017, jersey: '8', games: 74 },
      { team: 'CHA', start: 2017, end: 2018, jersey: '12', games: 81 },
      { team: 'WAS', start: 2018, end: 2019, jersey: '21', games: 9 },
      { team: 'LAL', start: 2019, end: 2020, jersey: '39', games: 69 },
      { team: 'PHI', start: 2020, end: 2021, jersey: '39', games: 69 },
      { team: 'LAL', start: 2021, end: 2022, jersey: '39', games: 60 },
    ],
  },
  {
    name: 'Paul Pierce', position: 'SF', tier: 'EASY', draftedBy: 'BOS', draftYear: 1998, draftPick: '#10 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'BOS', start: 1998, end: 2013, jersey: '34', games: 1102 },
      { team: 'BKN', start: 2013, end: 2014, jersey: '34', games: 75 },
      { team: 'WAS', start: 2014, end: 2015, jersey: '34', games: 73 },
      { team: 'LAC', start: 2015, end: 2017, jersey: '34', games: 93 },
    ],
  },
  {
    name: 'Ray Allen', position: 'SG', tier: 'EASY', draftedBy: 'MIN', draftYear: 1996, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'MIL', start: 1996, end: 2003, jersey: '34', games: 494 },
      { team: 'OKC', start: 2003, end: 2007, jersey: '34', games: 296, label: 'Seattle SuperSonics' },
      { team: 'BOS', start: 2007, end: 2012, jersey: '20', games: 358 },
      { team: 'MIA', start: 2012, end: 2014, jersey: '34', games: 152 },
    ],
  },
  {
    name: 'Reggie Miller', position: 'SG', tier: 'EASY', draftedBy: 'IND', draftYear: 1987, draftPick: '#11 overall', oneTeamLifer: true, retired: true, seasons: 18,
    stints: [{ team: 'IND', start: 1987, end: 2005, jersey: '31', games: 1389 }],
  },
  {
    name: 'Isiah Thomas', position: 'PG', tier: 'EASY', draftedBy: 'DET', draftYear: 1981, draftPick: '#2 overall', oneTeamLifer: true, retired: true, seasons: 13,
    stints: [{ team: 'DET', start: 1981, end: 1994, jersey: '11', games: 979 }],
  },
  {
    name: 'Vince Carter', position: 'SG', tier: 'EASY', draftedBy: 'GSW', draftYear: 1998, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 22,
    stints: [
      { team: 'TOR', start: 1998, end: 2004, jersey: '15', games: 403 },
      { team: 'BKN', start: 2004, end: 2009, jersey: '15', games: 374, label: 'New Jersey Nets' },
      { team: 'ORL', start: 2009, end: 2010, jersey: '15', games: 97 },
      { team: 'PHX', start: 2010, end: 2011, jersey: '25', games: 51 },
      { team: 'DAL', start: 2011, end: 2014, jersey: '25', games: 223 },
      { team: 'MEM', start: 2014, end: 2017, jersey: '15', games: 199 },
      { team: 'SAC', start: 2017, end: 2018, jersey: '15', games: 58 },
      { team: 'ATL', start: 2018, end: 2020, jersey: '15', games: 136 },
    ],
  },
  {
    name: 'Tracy McGrady', position: 'SG', tier: 'EASY', draftedBy: 'TOR', draftYear: 1997, draftPick: '#9 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'TOR', start: 1997, end: 2000, jersey: '1', games: 192 },
      { team: 'ORL', start: 2000, end: 2004, jersey: '1', games: 295 },
      { team: 'HOU', start: 2004, end: 2010, jersey: '1', games: 303 },
      { team: 'NYK', start: 2010, end: 2010, jersey: '3', games: 24 },
      { team: 'DET', start: 2010, end: 2011, jersey: '1', games: 72 },
      { team: 'ATL', start: 2011, end: 2012, jersey: '1', games: 52 },
    ],
  },
  {
    name: 'Steve Nash', position: 'PG', tier: 'EASY', draftedBy: 'PHX', draftYear: 1996, draftPick: '#15 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'PHX', start: 1996, end: 1998, jersey: '13', games: 141 },
      { team: 'DAL', start: 1998, end: 2004, jersey: '13', games: 408 },
      { team: 'PHX', start: 2004, end: 2012, jersey: '13', games: 603 },
      { team: 'LAL', start: 2012, end: 2014, jersey: '10', games: 65 },
    ],
  },
  {
    name: 'Jason Kidd', position: 'PG', tier: 'EASY', draftedBy: 'DAL', draftYear: 1994, draftPick: '#2 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'DAL', start: 1994, end: 1996, jersey: '5', games: 182 },
      { team: 'PHX', start: 1996, end: 2001, jersey: '32', games: 318 },
      { team: 'BKN', start: 2001, end: 2008, jersey: '5', games: 506, label: 'New Jersey Nets' },
      { team: 'DAL', start: 2008, end: 2012, jersey: '2', games: 318 },
      { team: 'NYK', start: 2012, end: 2013, jersey: '5', games: 76 },
    ],
  },
  {
    name: 'Derrick Rose', position: 'PG', tier: 'EASY', draftedBy: 'CHI', draftYear: 2008, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'CHI', start: 2008, end: 2016, jersey: '1', games: 406 },
      { team: 'NYK', start: 2016, end: 2017, jersey: '25', games: 64 },
      { team: 'CLE', start: 2017, end: 2018, jersey: '1', games: 16 },
      { team: 'MIN', start: 2018, end: 2019, jersey: '25', games: 60 },
      { team: 'DET', start: 2019, end: 2021, jersey: '25', games: 65 },
      { team: 'NYK', start: 2021, end: 2023, jersey: '4', games: 88 },
      { team: 'MEM', start: 2023, end: 2024, jersey: '23', games: 24 },
    ],
  },
  {
    name: 'Manu Ginobili', position: 'SG', tier: 'EASY', draftedBy: 'SAS', draftYear: 1999, draftPick: '#57 overall', oneTeamLifer: true, retired: true, seasons: 16,
    stints: [{ team: 'SAS', start: 2002, end: 2018, jersey: '20', games: 1057 }],
  },
  {
    name: 'Tony Parker', position: 'PG', tier: 'EASY', draftedBy: 'SAS', draftYear: 2001, draftPick: '#28 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'SAS', start: 2001, end: 2018, jersey: '9', games: 1198 },
      { team: 'CHA', start: 2018, end: 2019, jersey: '9', games: 56 },
    ],
  },
  {
    name: 'Yao Ming', position: 'C', tier: 'EASY', draftedBy: 'HOU', draftYear: 2002, draftPick: '#1 overall', oneTeamLifer: true, retired: true, seasons: 8,
    stints: [{ team: 'HOU', start: 2002, end: 2011, jersey: '11', games: 486 }],
  },
  {
    name: 'Paul George', position: 'SF', tier: 'EASY', draftedBy: 'IND', draftYear: 2010, draftPick: '#10 overall', oneTeamLifer: false, retired: false, seasons: 16,
    stints: [
      { team: 'IND', start: 2010, end: 2017, jersey: '13', games: 448 },
      { team: 'OKC', start: 2017, end: 2019, jersey: '13', games: 156 },
      { team: 'LAC', start: 2019, end: 2024, jersey: '13', games: 263 },
      { team: 'PHI', start: 2024, end: 2026, jersey: '8', games: 90 },
          { team: 'BOS', start: 2026, end: 2027, jersey: '8', games: 20 },
    ],
  },
  {
    name: 'Ja Morant', position: 'PG', tier: 'EASY', draftedBy: 'MEM', draftYear: 2019, draftPick: '#2 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'MEM', start: 2019, end: 2026, jersey: '12', games: 350 },
      { team: 'POR', start: 2026, end: 2027, jersey: '12', games: 20 },
    ],
  },
  {
    name: 'Jalen Brunson', position: 'PG', tier: 'EASY', draftedBy: 'DAL', draftYear: 2018, draftPick: '#33 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'DAL', start: 2018, end: 2022, jersey: '13', games: 277 },
      { team: 'NYK', start: 2022, end: 2026, jersey: '11', games: 280 },
    ],
  },
  {
    name: 'Karl-Anthony Towns', position: 'C', tier: 'EASY', draftedBy: 'MIN', draftYear: 2015, draftPick: '#1 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'MIN', start: 2015, end: 2024, jersey: '32', games: 573 },
      { team: 'NYK', start: 2024, end: 2026, jersey: '32', games: 120 },
    ],
  },
  {
    name: 'Donovan Mitchell', position: 'SG', tier: 'EASY', draftedBy: 'DEN', draftYear: 2017, draftPick: '#13 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'UTA', start: 2017, end: 2022, jersey: '45', games: 345 },
      { team: 'CLE', start: 2022, end: 2026, jersey: '45', games: 250 },
    ],
  },
  {
    name: 'Trae Young', position: 'PG', tier: 'EASY', draftedBy: 'DAL', draftYear: 2018, draftPick: '#5 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'ATL', start: 2018, end: 2026, jersey: '11', games: 520 },
      { team: 'WAS', start: 2026, end: 2027, jersey: '11', games: 25 },
    ],
  },
  {
    name: 'Bam Adebayo', position: 'C', tier: 'EASY', draftedBy: 'MIA', draftYear: 2017, draftPick: '#14 overall', oneTeamLifer: true, retired: false, seasons: 9,
    stints: [{ team: 'MIA', start: 2017, end: 2026, jersey: '13', games: 620 }],
  },
  {
    name: 'Zion Williamson', position: 'PF', tier: 'EASY', draftedBy: 'NOP', draftYear: 2019, draftPick: '#1 overall', oneTeamLifer: true, retired: false, seasons: 7,
    stints: [{ team: 'NOP', start: 2019, end: 2026, jersey: '1', games: 250 }],
  },
  {
    name: 'LaMelo Ball', position: 'PG', tier: 'EASY', draftedBy: 'CHA', draftYear: 2020, draftPick: '#3 overall', oneTeamLifer: false, retired: false, seasons: 6,
    stints: [
      { team: 'CHA', start: 2020, end: 2026, jersey: '1', games: 280 },
      { team: 'MIN', start: 2026, end: 2027, jersey: '1', games: 20 },
    ],
  },
  {
    name: 'Paolo Banchero', position: 'PF', tier: 'EASY', draftedBy: 'ORL', draftYear: 2022, draftPick: '#1 overall', oneTeamLifer: true, retired: false, seasons: 4,
    stints: [{ team: 'ORL', start: 2022, end: 2026, jersey: '5', games: 250 }],
  },
  {
    name: 'Cade Cunningham', position: 'PG', tier: 'EASY', draftedBy: 'DET', draftYear: 2021, draftPick: '#1 overall', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'DET', start: 2021, end: 2026, jersey: '2', games: 265 }],
  },
  {
    name: 'Tyrese Haliburton', position: 'PG', tier: 'EASY', draftedBy: 'SAC', draftYear: 2020, draftPick: '#12 overall', oneTeamLifer: false, retired: false, seasons: 6,
    stints: [
      { team: 'SAC', start: 2020, end: 2022, jersey: '0', games: 109 },
      { team: 'IND', start: 2022, end: 2026, jersey: '0', games: 250 },
    ],
  },
  {
    name: 'Tyrese Maxey', position: 'PG', tier: 'EASY', draftedBy: 'PHI', draftYear: 2020, draftPick: '#21 overall', oneTeamLifer: true, retired: false, seasons: 6,
    stints: [{ team: 'PHI', start: 2020, end: 2026, jersey: '0', games: 390 }],
  },
  {
    name: 'Cooper Flagg', position: 'SF', tier: 'EASY', draftedBy: 'DAL', draftYear: 2025, draftPick: '#1 overall', oneTeamLifer: true, retired: false, seasons: 1,
    stints: [{ team: 'DAL', start: 2025, end: 2026, jersey: '32', games: 60 }],
  },

  // === TIER: MEDIUM (All-Stars, Champions, Famous Journeymen) ===
  {
    name: 'Jrue Holiday', position: 'PG', tier: 'MEDIUM', draftedBy: 'PHI', draftYear: 2009, draftPick: '#17 overall', oneTeamLifer: false, retired: false, seasons: 17,
    stints: [
      { team: 'PHI', start: 2009, end: 2013, jersey: '11', games: 298 },
      { team: 'NOP', start: 2013, end: 2020, jersey: '11', games: 415 },
      { team: 'MIL', start: 2020, end: 2023, jersey: '21', games: 193 },
      { team: 'BOS', start: 2023, end: 2025, jersey: '4', games: 131 },
          { team: 'POR', start: 2025, end: 2027, jersey: '4', games: 75 },
    ],
  },
  {
    name: 'Rudy Gobert', position: 'C', tier: 'MEDIUM', draftedBy: 'DEN', draftYear: 2013, draftPick: '#27 overall', oneTeamLifer: false, retired: false, seasons: 13,
    stints: [
      { team: 'UTA', start: 2013, end: 2022, jersey: '27', games: 611 },
      { team: 'MIN', start: 2022, end: 2026, jersey: '27', games: 280 },
    ],
  },
  {
    name: 'Pascal Siakam', position: 'PF', tier: 'MEDIUM', draftedBy: 'TOR', draftYear: 2016, draftPick: '#27 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'TOR', start: 2016, end: 2024, jersey: '43', games: 510 },
      { team: 'IND', start: 2024, end: 2026, jersey: '43', games: 165 },
    ],
  },
  {
    name: 'OG Anunoby', position: 'SF', tier: 'MEDIUM', draftedBy: 'TOR', draftYear: 2017, draftPick: '#23 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'TOR', start: 2017, end: 2023, jersey: '3', games: 395 },
      { team: 'NYK', start: 2023, end: 2026, jersey: '8', games: 140 },
    ],
  },
  {
    name: 'Mikal Bridges', position: 'SF', tier: 'MEDIUM', draftedBy: 'PHI', draftYear: 2018, draftPick: '#10 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'PHX', start: 2018, end: 2023, jersey: '25', games: 365 },
      { team: 'BKN', start: 2023, end: 2024, jersey: '1', games: 109 },
      { team: 'NYK', start: 2024, end: 2026, jersey: '25', games: 140 },
    ],
  },
  {
    name: 'Kristaps Porzingis', position: 'C', tier: 'MEDIUM', draftedBy: 'NYK', draftYear: 2015, draftPick: '#4 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'NYK', start: 2015, end: 2018, jersey: '6', games: 186 },
      { team: 'DAL', start: 2019, end: 2022, jersey: '6', games: 134 },
      { team: 'WAS', start: 2022, end: 2023, jersey: '6', games: 82 },
      { team: 'BOS', start: 2023, end: 2025, jersey: '8', games: 99 },
          { team: 'ATL', start: 2025, end: 2026, jersey: '8', games: 35 },
      { team: 'GSW', start: 2026, end: 2027, jersey: '8', games: 25 },
    ],
  },
  {
    name: 'Brandon Ingram', position: 'SF', tier: 'MEDIUM', draftedBy: 'LAL', draftYear: 2016, draftPick: '#2 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'LAL', start: 2016, end: 2019, jersey: '14', games: 190 },
      { team: 'NOP', start: 2019, end: 2025, jersey: '14', games: 305 },
      { team: 'TOR', start: 2025, end: 2026, jersey: '3', games: 55 },
          { team: 'LAC', start: 2026, end: 2027, jersey: '14', games: 20 },
    ],
  },
  {
    name: 'Zach LaVine', position: 'SG', tier: 'MEDIUM', draftedBy: 'MIN', draftYear: 2014, draftPick: '#13 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'MIN', start: 2014, end: 2017, jersey: '8', games: 206 },
      { team: 'CHI', start: 2017, end: 2025, jersey: '8', games: 416 },
      { team: 'SAC', start: 2025, end: 2026, jersey: '8', games: 70 },
    ],
  },
  {
    name: 'DeMar DeRozan', position: 'SG', tier: 'MEDIUM', draftedBy: 'TOR', draftYear: 2009, draftPick: '#9 overall', oneTeamLifer: false, retired: false, seasons: 17,
    stints: [
      { team: 'TOR', start: 2009, end: 2018, jersey: '10', games: 675 },
      { team: 'SAS', start: 2018, end: 2021, jersey: '10', games: 206 },
      { team: 'CHI', start: 2021, end: 2024, jersey: '11', games: 229 },
      { team: 'SAC', start: 2024, end: 2026, jersey: '10', games: 125 },
          { team: 'DEN', start: 2026, end: 2027, jersey: '10', games: 15 },
    ],
  },
  {
    name: 'Domantas Sabonis', position: 'C', tier: 'MEDIUM', draftedBy: 'ORL', draftYear: 2016, draftPick: '#11 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'OKC', start: 2016, end: 2017, jersey: '3', games: 81 },
      { team: 'IND', start: 2017, end: 2022, jersey: '11', games: 317 },
      { team: 'SAC', start: 2022, end: 2026, jersey: '10', games: 280 },
    ],
  },
  {
    name: "De'Aaron Fox", position: 'PG', tier: 'MEDIUM', draftedBy: 'SAC', draftYear: 2017, draftPick: '#5 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'SAC', start: 2017, end: 2025, jersey: '5', games: 514 },
      { team: 'SAS', start: 2025, end: 2026, jersey: '4', games: 65 },
    ],
  },
  {
    name: 'Julius Randle', position: 'PF', tier: 'MEDIUM', draftedBy: 'LAL', draftYear: 2014, draftPick: '#7 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'LAL', start: 2014, end: 2018, jersey: '30', games: 238 },
      { team: 'NOP', start: 2018, end: 2019, jersey: '30', games: 73 },
      { team: 'NYK', start: 2019, end: 2024, jersey: '30', games: 330 },
      { team: 'MIN', start: 2024, end: 2026, jersey: '30', games: 120 },
          { team: 'BKN', start: 2026, end: 2027, jersey: '30', games: 20 },
    ],
  },
  {
    name: 'Lauri Markkanen', position: 'PF', tier: 'MEDIUM', draftedBy: 'MIN', draftYear: 2017, draftPick: '#7 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'CHI', start: 2017, end: 2021, jersey: '24', games: 221 },
      { team: 'CLE', start: 2021, end: 2022, jersey: '24', games: 61 },
      { team: 'UTA', start: 2022, end: 2026, jersey: '23', games: 210 },
    ],
  },
  {
    name: 'Bradley Beal', position: 'SG', tier: 'MEDIUM', draftedBy: 'WAS', draftYear: 2012, draftPick: '#3 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'WAS', start: 2012, end: 2023, jersey: '3', games: 695 },
      { team: 'PHX', start: 2023, end: 2025, jersey: '3', games: 106 },
          { team: 'LAC', start: 2025, end: 2027, jersey: '3', games: 45 },
    ],
  },
  {
    name: 'Andrew Wiggins', position: 'SF', tier: 'MEDIUM', draftedBy: 'CLE', draftYear: 2014, draftPick: '#1 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'MIN', start: 2014, end: 2020, jersey: '22', games: 442 },
      { team: 'GSW', start: 2020, end: 2025, jersey: '22', games: 307 },
      { team: 'MIA', start: 2025, end: 2026, jersey: '22', games: 65 },
    ],
  },
  {
    name: 'Dejounte Murray', position: 'PG', tier: 'MEDIUM', draftedBy: 'SAS', draftYear: 2016, draftPick: '#29 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'SAS', start: 2016, end: 2022, jersey: '5', games: 320 },
      { team: 'ATL', start: 2022, end: 2024, jersey: '5', games: 152 },
      { team: 'NOP', start: 2024, end: 2026, jersey: '5', games: 70 },
          { team: 'PHX', start: 2026, end: 2027, jersey: '5', games: 15 },
    ],
  },
  {
    name: 'CJ McCollum', position: 'SG', tier: 'MEDIUM', draftedBy: 'POR', draftYear: 2013, draftPick: '#10 overall', oneTeamLifer: false, retired: false, seasons: 13,
    stints: [
      { team: 'POR', start: 2013, end: 2022, jersey: '3', games: 564 },
      { team: 'NOP', start: 2022, end: 2025, jersey: '3', games: 223 },
          { team: 'WAS', start: 2025, end: 2026, jersey: '3', games: 35 },
      { team: 'ATL', start: 2026, end: 2027, jersey: '3', games: 30 },
    ],
  },
  {
    name: 'Derrick White', position: 'SG', tier: 'MEDIUM', draftedBy: 'SAS', draftYear: 2017, draftPick: '#29 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'SAS', start: 2017, end: 2022, jersey: '4', games: 237 },
      { team: 'BOS', start: 2022, end: 2026, jersey: '9', games: 280 },
    ],
  },
  {
    name: 'Aaron Gordon', position: 'PF', tier: 'MEDIUM', draftedBy: 'ORL', draftYear: 2014, draftPick: '#4 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'ORL', start: 2014, end: 2021, jersey: '00', games: 428 },
      { team: 'DEN', start: 2021, end: 2026, jersey: '32', games: 310 },
          { team: 'LAC', start: 2026, end: 2027, jersey: '32', games: 8 },
    ],
  },
  {
    name: 'Kyle Lowry', position: 'PG', tier: 'MEDIUM', draftedBy: 'MEM', draftYear: 2006, draftPick: '#24 overall', oneTeamLifer: false, retired: false, seasons: 19,
    stints: [
      { team: 'MEM', start: 2006, end: 2009, jersey: '1', games: 141 },
      { team: 'HOU', start: 2009, end: 2012, jersey: '7', games: 218 },
      { team: 'TOR', start: 2012, end: 2021, jersey: '7', games: 601 },
      { team: 'MIA', start: 2021, end: 2024, jersey: '7', games: 155 },
      { team: 'PHI', start: 2024, end: 2026, jersey: '7', games: 70 },
    ],
  },
  {
    name: 'Mike Conley', position: 'PG', tier: 'MEDIUM', draftedBy: 'MEM', draftYear: 2007, draftPick: '#4 overall', oneTeamLifer: false, retired: false, seasons: 19,
    stints: [
      { team: 'MEM', start: 2007, end: 2019, jersey: '11', games: 788 },
      { team: 'UTA', start: 2019, end: 2023, jersey: '10', games: 213 },
      { team: 'MIN', start: 2023, end: 2026, jersey: '10', games: 195 },
          { team: 'BOS', start: 2026, end: 2027, jersey: '10', games: 20 },
    ],
  },
  {
    name: 'Kevin Love', position: 'PF', tier: 'MEDIUM', draftedBy: 'MEM', draftYear: 2008, draftPick: '#5 overall', oneTeamLifer: false, retired: false, seasons: 18,
    stints: [
      { team: 'MIN', start: 2008, end: 2014, jersey: '42', games: 364 },
      { team: 'CLE', start: 2014, end: 2023, jersey: '0', games: 489 },
      { team: 'MIA', start: 2023, end: 2025, jersey: '42', games: 112 },
          { team: 'UTA', start: 2025, end: 2026, jersey: '42', games: 30 },
    ],
  },
  {
    name: 'Rajon Rondo', position: 'PG', tier: 'MEDIUM', draftedBy: 'PHX', draftYear: 2006, draftPick: '#21 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'BOS', start: 2006, end: 2014, jersey: '9', games: 527 },
      { team: 'DAL', start: 2014, end: 2015, jersey: '9', games: 46 },
      { team: 'SAC', start: 2015, end: 2016, jersey: '9', games: 72 },
      { team: 'CHI', start: 2016, end: 2017, jersey: '9', games: 69 },
      { team: 'NOP', start: 2017, end: 2018, jersey: '9', games: 65 },
      { team: 'LAL', start: 2018, end: 2020, jersey: '9', games: 94 },
      { team: 'ATL', start: 2020, end: 2021, jersey: '7', games: 27 },
      { team: 'LAC', start: 2021, end: 2021, jersey: '4', games: 18 },
      { team: 'LAL', start: 2021, end: 2022, jersey: '4', games: 18 },
      { team: 'CLE', start: 2022, end: 2022, jersey: '1', games: 21 },
    ],
  },
  {
    name: 'Pau Gasol', position: 'PF', tier: 'MEDIUM', draftedBy: 'ATL', draftYear: 2001, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'MEM', start: 2001, end: 2008, jersey: '16', games: 476 },
      { team: 'LAL', start: 2008, end: 2014, jersey: '16', games: 429 },
      { team: 'CHI', start: 2014, end: 2016, jersey: '16', games: 150 },
      { team: 'SAS', start: 2016, end: 2019, jersey: '16', games: 168 },
      { team: 'MIL', start: 2019, end: 2019, jersey: '17', games: 3 },
    ],
  },
  {
    name: 'Marc Gasol', position: 'C', tier: 'MEDIUM', draftedBy: 'LAL', draftYear: 2007, draftPick: '#48 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'MEM', start: 2008, end: 2019, jersey: '33', games: 769 },
      { team: 'TOR', start: 2019, end: 2020, jersey: '33', games: 70 },
      { team: 'LAL', start: 2020, end: 2021, jersey: '14', games: 52 },
    ],
  },
  {
    name: 'Andre Iguodala', position: 'SF', tier: 'MEDIUM', draftedBy: 'PHI', draftYear: 2004, draftPick: '#9 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'PHI', start: 2004, end: 2012, jersey: '9', games: 615 },
      { team: 'DEN', start: 2012, end: 2013, jersey: '9', games: 80 },
      { team: 'GSW', start: 2013, end: 2019, jersey: '9', games: 413 },
      { team: 'MIA', start: 2020, end: 2021, jersey: '28', games: 84 },
      { team: 'GSW', start: 2021, end: 2023, jersey: '9', games: 39 },
    ],
  },
  {
    name: 'Blake Griffin', position: 'PF', tier: 'MEDIUM', draftedBy: 'LAC', draftYear: 2009, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'LAC', start: 2010, end: 2018, jersey: '32', games: 504 },
      { team: 'DET', start: 2018, end: 2021, jersey: '23', games: 138 },
      { team: 'BKN', start: 2021, end: 2022, jersey: '2', games: 82 },
      { team: 'BOS', start: 2022, end: 2023, jersey: '91', games: 41 },
    ],
  },
  {
    name: 'Chris Bosh', position: 'PF', tier: 'MEDIUM', draftedBy: 'TOR', draftYear: 2003, draftPick: '#4 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'TOR', start: 2003, end: 2010, jersey: '4', games: 509 },
      { team: 'MIA', start: 2010, end: 2016, jersey: '1', games: 384 },
    ],
  },
  {
    name: 'Chauncey Billups', position: 'PG', tier: 'MEDIUM', draftedBy: 'BOS', draftYear: 1997, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'BOS', start: 1997, end: 1998, jersey: '4', games: 51 },
      { team: 'TOR', start: 1998, end: 1998, jersey: '4', games: 29 },
      { team: 'DEN', start: 1998, end: 2000, jersey: '4', games: 58 },
      { team: 'MIN', start: 2000, end: 2002, jersey: '4', games: 159 },
      { team: 'DET', start: 2002, end: 2008, jersey: '1', games: 482 },
      { team: 'DEN', start: 2008, end: 2011, jersey: '1', games: 201 },
      { team: 'NYK', start: 2011, end: 2011, jersey: '4', games: 21 },
      { team: 'LAC', start: 2011, end: 2013, jersey: '1', games: 42 },
      { team: 'DET', start: 2013, end: 2014, jersey: '1', games: 19 },
    ],
  },
  {
    name: 'Ben Wallace', position: 'C', tier: 'MEDIUM', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'WAS', start: 1996, end: 1999, jersey: '30', games: 167 },
      { team: 'ORL', start: 1999, end: 2000, jersey: '4', games: 81 },
      { team: 'DET', start: 2000, end: 2006, jersey: '3', games: 479 },
      { team: 'CHI', start: 2006, end: 2008, jersey: '3', games: 127 },
      { team: 'CLE', start: 2008, end: 2009, jersey: '4', games: 78 },
      { team: 'DET', start: 2009, end: 2012, jersey: '6', games: 176 },
    ],
  },
  {
    name: 'Al Horford', position: 'C', tier: 'MEDIUM', draftedBy: 'ATL', draftYear: 2007, draftPick: '#3 overall', oneTeamLifer: false, retired: false, seasons: 19,
    stints: [
      { team: 'ATL', start: 2007, end: 2016, jersey: '15', games: 578 },
      { team: 'BOS', start: 2016, end: 2019, jersey: '42', games: 208 },
      { team: 'PHI', start: 2019, end: 2020, jersey: '42', games: 67 },
      { team: 'OKC', start: 2020, end: 2021, jersey: '42', games: 28 },
      { team: 'BOS', start: 2021, end: 2025, jersey: '42', games: 257 },
          { team: 'GSW', start: 2025, end: 2027, jersey: '42', games: 60 },
    ],
  },
  {
    name: 'Brook Lopez', position: 'C', tier: 'MEDIUM', draftedBy: 'BKN', draftYear: 2008, draftPick: '#10 overall', oneTeamLifer: false, retired: false, seasons: 18,
    stints: [
      { team: 'BKN', start: 2008, end: 2017, jersey: '11', games: 562, label: 'NJ / Brooklyn Nets' },
      { team: 'LAL', start: 2017, end: 2018, jersey: '11', games: 74 },
      { team: 'MIL', start: 2018, end: 2025, jersey: '11', games: 469 },
          { team: 'LAC', start: 2025, end: 2027, jersey: '11', games: 75 },
    ],
  },
  {
    name: 'Khris Middleton', position: 'SF', tier: 'MEDIUM', draftedBy: 'DET', draftYear: 2012, draftPick: '#39 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'DET', start: 2012, end: 2013, jersey: '32', games: 27 },
      { team: 'MIL', start: 2013, end: 2025, jersey: '22', games: 735 },
      { team: 'WAS', start: 2025, end: 2026, jersey: '32', games: 55 },
          { team: 'DAL', start: 2026, end: 2027, jersey: '32', games: 20 },
    ],
  },
  {
    name: 'Jamal Murray', position: 'PG', tier: 'MEDIUM', draftedBy: 'DEN', draftYear: 2016, draftPick: '#7 overall', oneTeamLifer: true, retired: false, seasons: 10,
    stints: [{ team: 'DEN', start: 2016, end: 2026, jersey: '27', games: 530 }],
  },
  {
    name: 'Darius Garland', position: 'PG', tier: 'MEDIUM', draftedBy: 'CLE', draftYear: 2019, draftPick: '#5 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'CLE', start: 2019, end: 2026, jersey: '10', games: 390 },
      { team: 'LAC', start: 2026, end: 2027, jersey: '10', games: 25 },
    ],
  },
  {
    name: 'Evan Mobley', position: 'PF', tier: 'MEDIUM', draftedBy: 'CLE', draftYear: 2021, draftPick: '#3 overall', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'CLE', start: 2021, end: 2026, jersey: '4', games: 320 }],
  },
  {
    name: 'Jarrett Allen', position: 'C', tier: 'MEDIUM', draftedBy: 'BKN', draftYear: 2017, draftPick: '#22 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'BKN', start: 2017, end: 2021, jersey: '31', games: 234 },
      { team: 'CLE', start: 2021, end: 2026, jersey: '31', games: 340 },
    ],
  },
  {
    name: 'Scottie Barnes', position: 'SF', tier: 'MEDIUM', draftedBy: 'TOR', draftYear: 2021, draftPick: '#4 overall', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'TOR', start: 2021, end: 2026, jersey: '4', games: 320 }],
  },
  {
    name: 'Chet Holmgren', position: 'C', tier: 'MEDIUM', draftedBy: 'OKC', draftYear: 2022, draftPick: '#2 overall', oneTeamLifer: true, retired: false, seasons: 3,
    stints: [{ team: 'OKC', start: 2023, end: 2026, jersey: '7', games: 180 }],
  },
  {
    name: 'Jalen Williams', position: 'SF', tier: 'MEDIUM', draftedBy: 'OKC', draftYear: 2022, draftPick: '#12 overall', oneTeamLifer: true, retired: false, seasons: 4,
    stints: [{ team: 'OKC', start: 2022, end: 2026, jersey: '8', games: 260 }],
  },
  {
    name: 'Alperen Sengun', position: 'C', tier: 'MEDIUM', draftedBy: 'OKC', draftYear: 2021, draftPick: '#16 overall', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'HOU', start: 2021, end: 2026, jersey: '28', games: 340 }],
  },
  {
    name: 'Jaren Jackson Jr.', position: 'PF', tier: 'MEDIUM', draftedBy: 'MEM', draftYear: 2018, draftPick: '#4 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'MEM', start: 2018, end: 2026, jersey: '13', games: 460 },
      { team: 'UTA', start: 2026, end: 2027, jersey: '13', games: 25 },
    ],
  },
  {
    name: 'Tyler Herro', position: 'SG', tier: 'MEDIUM', draftedBy: 'MIA', draftYear: 2019, draftPick: '#13 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'MIA', start: 2019, end: 2026, jersey: '14', games: 390 },
      { team: 'MIL', start: 2026, end: 2027, jersey: '14', games: 20 },
    ],
  },
  {
    name: 'Franz Wagner', position: 'SF', tier: 'MEDIUM', draftedBy: 'ORL', draftYear: 2021, draftPick: '#8 overall', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'ORL', start: 2021, end: 2026, jersey: '22', games: 330 }],
  },
  {
    name: 'LaMarcus Aldridge', position: 'PF', tier: 'MEDIUM', draftedBy: 'CHI', draftYear: 2006, draftPick: '#2 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'POR', start: 2006, end: 2015, jersey: '12', games: 648 },
      { team: 'SAS', start: 2015, end: 2021, jersey: '12', games: 376 },
      { team: 'BKN', start: 2021, end: 2022, jersey: '21', games: 52 },
    ],
  },
  {
    name: 'DeMarcus Cousins', position: 'C', tier: 'MEDIUM', draftedBy: 'SAC', draftYear: 2010, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 12,
    stints: [
      { team: 'SAC', start: 2010, end: 2017, jersey: '15', games: 470 },
      { team: 'NOP', start: 2017, end: 2018, jersey: '0', games: 65 },
      { team: 'GSW', start: 2018, end: 2019, jersey: '0', games: 30 },
      { team: 'HOU', start: 2020, end: 2021, jersey: '15', games: 25 },
      { team: 'LAC', start: 2021, end: 2021, jersey: '15', games: 16 },
      { team: 'MIL', start: 2021, end: 2022, jersey: '15', games: 17 },
      { team: 'DEN', start: 2022, end: 2022, jersey: '4', games: 31 },
    ],
  },
  {
    name: 'Isaiah Thomas', position: 'PG', tier: 'MEDIUM', draftedBy: 'SAC', draftYear: 2011, draftPick: '#60 overall', oneTeamLifer: false, retired: true, seasons: 12,
    stints: [
      { team: 'SAC', start: 2011, end: 2014, jersey: '22', games: 216 },
      { team: 'PHX', start: 2014, end: 2015, jersey: '3', games: 46 },
      { team: 'BOS', start: 2015, end: 2017, jersey: '4', games: 179 },
      { team: 'CLE', start: 2017, end: 2018, jersey: '3', games: 15 },
      { team: 'LAL', start: 2018, end: 2018, jersey: '3', games: 17 },
      { team: 'DEN', start: 2018, end: 2019, jersey: '0', games: 12 },
      { team: 'WAS', start: 2019, end: 2020, jersey: '4', games: 40 },
    ],
  },
  {
    name: 'Andre Drummond', position: 'C', tier: 'MEDIUM', draftedBy: 'DET', draftYear: 2012, draftPick: '#9 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'DET', start: 2012, end: 2020, jersey: '0', games: 591 },
      { team: 'CLE', start: 2020, end: 2021, jersey: '3', games: 33 },
      { team: 'LAL', start: 2021, end: 2021, jersey: '2', games: 21 },
      { team: 'PHI', start: 2021, end: 2022, jersey: '1', games: 49 },
      { team: 'BKN', start: 2022, end: 2022, jersey: '0', games: 24 },
      { team: 'CHI', start: 2022, end: 2024, jersey: '3', games: 146 },
      { team: 'PHI', start: 2024, end: 2026, jersey: '1', games: 70 },
    ],
  },
  {
    name: 'Nikola Vucevic', position: 'C', tier: 'MEDIUM', draftedBy: 'PHI', draftYear: 2011, draftPick: '#16 overall', oneTeamLifer: false, retired: false, seasons: 15,
    stints: [
      { team: 'PHI', start: 2011, end: 2012, jersey: '8', games: 51 },
      { team: 'ORL', start: 2012, end: 2021, jersey: '9', games: 591 },
      { team: 'CHI', start: 2021, end: 2026, jersey: '9', games: 335 },
    ],
  },
  {
    name: 'Tobias Harris', position: 'PF', tier: 'MEDIUM', draftedBy: 'CHA', draftYear: 2011, draftPick: '#19 overall', oneTeamLifer: false, retired: false, seasons: 15,
    stints: [
      { team: 'MIL', start: 2011, end: 2013, jersey: '15', games: 70 },
      { team: 'ORL', start: 2013, end: 2016, jersey: '12', games: 214 },
      { team: 'DET', start: 2016, end: 2018, jersey: '34', games: 157 },
      { team: 'LAC', start: 2018, end: 2019, jersey: '34', games: 87 },
      { team: 'PHI', start: 2019, end: 2024, jersey: '12', games: 378 },
      { team: 'DET', start: 2024, end: 2026, jersey: '12', games: 115 },
    ],
  },

  // === TIER: HARD (Cult Veterans, Historic Stars, Ultimate Journeymen) ===
  {
    name: 'Jeff Green', position: 'PF', tier: 'HARD', draftedBy: 'BOS', draftYear: 2007, draftPick: '#5 overall', oneTeamLifer: false, retired: false, seasons: 18,
    stints: [
      { team: 'OKC', start: 2007, end: 2011, jersey: '22', games: 291, label: 'Seattle / OKC Thunder' },
      { team: 'BOS', start: 2011, end: 2015, jersey: '8', games: 222 },
      { team: 'MEM', start: 2015, end: 2016, jersey: '32', games: 98 },
      { team: 'LAC', start: 2016, end: 2016, jersey: '8', games: 27 },
      { team: 'ORL', start: 2016, end: 2017, jersey: '34', games: 69 },
      { team: 'CLE', start: 2017, end: 2018, jersey: '32', games: 78 },
      { team: 'WAS', start: 2018, end: 2019, jersey: '32', games: 77 },
      { team: 'UTA', start: 2019, end: 2020, jersey: '22', games: 30 },
      { team: 'HOU', start: 2020, end: 2020, jersey: '32', games: 18 },
      { team: 'BKN', start: 2020, end: 2021, jersey: '8', games: 68 },
      { team: 'DEN', start: 2021, end: 2023, jersey: '32', games: 131 },
      { team: 'HOU', start: 2023, end: 2025, jersey: '32', games: 110 },
    ],
  },
  {
    name: 'Trevor Ariza', position: 'SF', tier: 'HARD', draftedBy: 'NYK', draftYear: 2004, draftPick: '#43 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'NYK', start: 2004, end: 2006, jersey: '21', games: 116 },
      { team: 'ORL', start: 2006, end: 2007, jersey: '1', games: 89 },
      { team: 'LAL', start: 2007, end: 2009, jersey: '3', games: 106 },
      { team: 'HOU', start: 2009, end: 2010, jersey: '1', games: 72 },
      { team: 'NOP', start: 2010, end: 2012, jersey: '1', games: 116 },
      { team: 'WAS', start: 2012, end: 2014, jersey: '1', games: 133 },
      { team: 'HOU', start: 2014, end: 2018, jersey: '1', games: 310 },
      { team: 'PHX', start: 2018, end: 2018, jersey: '3', games: 26 },
      { team: 'WAS', start: 2018, end: 2019, jersey: '1', games: 43 },
      { team: 'SAC', start: 2019, end: 2020, jersey: '0', games: 32 },
      { team: 'POR', start: 2020, end: 2020, jersey: '8', games: 21 },
      { team: 'MIA', start: 2021, end: 2021, jersey: '8', games: 30 },
      { team: 'LAL', start: 2021, end: 2022, jersey: '1', games: 24 },
    ],
  },
  {
    name: 'Jamal Crawford', position: 'SG', tier: 'HARD', draftedBy: 'CLE', draftYear: 2000, draftPick: '#8 overall', oneTeamLifer: false, retired: true, seasons: 20,
    stints: [
      { team: 'CHI', start: 2000, end: 2004, jersey: '1', games: 244 },
      { team: 'NYK', start: 2004, end: 2008, jersey: '11', games: 299 },
      { team: 'GSW', start: 2008, end: 2009, jersey: '6', games: 54 },
      { team: 'ATL', start: 2009, end: 2011, jersey: '11', games: 155 },
      { team: 'POR', start: 2011, end: 2012, jersey: '11', games: 60 },
      { team: 'LAC', start: 2012, end: 2017, jersey: '11', games: 382 },
      { team: 'MIN', start: 2017, end: 2018, jersey: '11', games: 80 },
      { team: 'PHX', start: 2018, end: 2019, jersey: '11', games: 64 },
      { team: 'BKN', start: 2020, end: 2020, jersey: '1', games: 1 },
    ],
  },
  {
    name: 'Lou Williams', position: 'SG', tier: 'HARD', draftedBy: 'PHI', draftYear: 2005, draftPick: '#45 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'PHI', start: 2005, end: 2012, jersey: '23', games: 455 },
      { team: 'ATL', start: 2012, end: 2014, jersey: '3', games: 99 },
      { team: 'TOR', start: 2014, end: 2015, jersey: '23', games: 80 },
      { team: 'LAL', start: 2015, end: 2017, jersey: '23', games: 125 },
      { team: 'HOU', start: 2017, end: 2017, jersey: '12', games: 23 },
      { team: 'LAC', start: 2017, end: 2021, jersey: '23', games: 261 },
      { team: 'ATL', start: 2021, end: 2022, jersey: '6', games: 80 },
    ],
  },
  {
    name: 'Danilo Gallinari', position: 'PF', tier: 'HARD', draftedBy: 'NYK', draftYear: 2008, draftPick: '#6 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'NYK', start: 2008, end: 2011, jersey: '8', games: 157 },
      { team: 'DEN', start: 2011, end: 2017, jersey: '8', games: 303 },
      { team: 'LAC', start: 2017, end: 2019, jersey: '8', games: 89 },
      { team: 'OKC', start: 2019, end: 2020, jersey: '8', games: 62 },
      { team: 'ATL', start: 2020, end: 2022, jersey: '8', games: 117 },
      { team: 'WAS', start: 2023, end: 2024, jersey: '88', games: 26 },
      { team: 'DET', start: 2024, end: 2024, jersey: '8', games: 6 },
      { team: 'MIL', start: 2024, end: 2024, jersey: '12', games: 17 },
    ],
  },
  {
    name: 'Marcus Morris', position: 'PF', tier: 'HARD', draftedBy: 'HOU', draftYear: 2011, draftPick: '#14 overall', oneTeamLifer: false, retired: false, seasons: 13,
    stints: [
      { team: 'HOU', start: 2011, end: 2013, jersey: '2', games: 71 },
      { team: 'PHX', start: 2013, end: 2015, jersey: '15', games: 186 },
      { team: 'DET', start: 2015, end: 2017, jersey: '13', games: 159 },
      { team: 'BOS', start: 2017, end: 2019, jersey: '13', games: 129 },
      { team: 'NYK', start: 2019, end: 2020, jersey: '13', games: 43 },
      { team: 'LAC', start: 2020, end: 2023, jersey: '8', games: 205 },
      { team: 'PHI', start: 2023, end: 2024, jersey: '5', games: 37 },
      { team: 'CLE', start: 2024, end: 2024, jersey: '24', games: 12 },
    ],
  },
  {
    name: 'Patrick Beverley', position: 'PG', tier: 'HARD', draftedBy: 'LAL', draftYear: 2009, draftPick: '#42 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'HOU', start: 2012, end: 2017, jersey: '2', games: 291 },
      { team: 'LAC', start: 2017, end: 2021, jersey: '21', games: 177 },
      { team: 'MIN', start: 2021, end: 2022, jersey: '22', games: 58 },
      { team: 'LAL', start: 2022, end: 2023, jersey: '21', games: 45 },
      { team: 'CHI', start: 2023, end: 2023, jersey: '21', games: 22 },
      { team: 'PHI', start: 2023, end: 2024, jersey: '22', games: 47 },
      { team: 'MIL', start: 2024, end: 2024, jersey: '21', games: 26 },
    ],
  },
  {
    name: 'Dennis Schroder', position: 'PG', tier: 'HARD', draftedBy: 'ATL', draftYear: 2013, draftPick: '#17 overall', oneTeamLifer: false, retired: false, seasons: 13,
    stints: [
      { team: 'ATL', start: 2013, end: 2018, jersey: '17', games: 352 },
      { team: 'OKC', start: 2018, end: 2020, jersey: '17', games: 144 },
      { team: 'LAL', start: 2020, end: 2021, jersey: '17', games: 61 },
      { team: 'BOS', start: 2021, end: 2022, jersey: '71', games: 49 },
      { team: 'HOU', start: 2022, end: 2022, jersey: '17', games: 15 },
      { team: 'LAL', start: 2022, end: 2023, jersey: '17', games: 66 },
      { team: 'TOR', start: 2023, end: 2024, jersey: '17', games: 51 },
      { team: 'BKN', start: 2024, end: 2025, jersey: '17', games: 52 },
      { team: 'DET', start: 2025, end: 2025, jersey: '17', games: 28 },
    ],
  },
  {
    name: 'Spencer Dinwiddie', position: 'PG', tier: 'HARD', draftedBy: 'DET', draftYear: 2014, draftPick: '#38 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'DET', start: 2014, end: 2016, jersey: '8', games: 46 },
      { team: 'BKN', start: 2016, end: 2021, jersey: '26', games: 274 },
      { team: 'WAS', start: 2021, end: 2022, jersey: '26', games: 44 },
      { team: 'DAL', start: 2022, end: 2023, jersey: '26', games: 76 },
      { team: 'BKN', start: 2023, end: 2024, jersey: '26', games: 74 },
      { team: 'LAL', start: 2024, end: 2024, jersey: '26', games: 28 },
      { team: 'DAL', start: 2024, end: 2025, jersey: '26', games: 79 },
    ],
  },
  {
    name: 'Kentavious Caldwell-Pope', position: 'SG', tier: 'HARD', draftedBy: 'DET', draftYear: 2013, draftPick: '#8 overall', oneTeamLifer: false, retired: false, seasons: 13,
    stints: [
      { team: 'DET', start: 2013, end: 2017, jersey: '5', games: 314 },
      { team: 'LAL', start: 2017, end: 2021, jersey: '1', games: 292 },
      { team: 'WAS', start: 2021, end: 2022, jersey: '1', games: 77 },
      { team: 'DEN', start: 2022, end: 2024, jersey: '5', games: 152 },
      { team: 'ORL', start: 2024, end: 2025, jersey: '3', games: 77 },
          { team: 'MEM', start: 2025, end: 2026, jersey: '1', games: 50 },
      { team: 'PHI', start: 2026, end: 2027, jersey: '1', games: 20 },
    ],
  },
  {
    name: 'Danny Green', position: 'SG', tier: 'HARD', draftedBy: 'CLE', draftYear: 2009, draftPick: '#46 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'CLE', start: 2009, end: 2010, jersey: '14', games: 20 },
      { team: 'SAS', start: 2010, end: 2018, jersey: '14', games: 520 },
      { team: 'TOR', start: 2018, end: 2019, jersey: '14', games: 80 },
      { team: 'LAL', start: 2019, end: 2020, jersey: '14', games: 68 },
      { team: 'PHI', start: 2020, end: 2022, jersey: '14', games: 131 },
      { team: 'MEM', start: 2022, end: 2023, jersey: '14', games: 3 },
      { team: 'CLE', start: 2023, end: 2023, jersey: '14', games: 8 },
    ],
  },
  {
    name: 'Eric Gordon', position: 'SG', tier: 'HARD', draftedBy: 'LAC', draftYear: 2008, draftPick: '#7 overall', oneTeamLifer: false, retired: false, seasons: 17,
    stints: [
      { team: 'LAC', start: 2008, end: 2011, jersey: '10', games: 196 },
      { team: 'NOP', start: 2011, end: 2016, jersey: '10', games: 221 },
      { team: 'HOU', start: 2016, end: 2023, jersey: '10', games: 379 },
      { team: 'LAC', start: 2023, end: 2023, jersey: '10', games: 22 },
      { team: 'PHX', start: 2023, end: 2024, jersey: '23', games: 68 },
      { team: 'PHI', start: 2024, end: 2025, jersey: '23', games: 39 },
    ],
  },
  {
    name: 'Ricky Rubio', position: 'PG', tier: 'HARD', draftedBy: 'MIN', draftYear: 2009, draftPick: '#5 overall', oneTeamLifer: false, retired: true, seasons: 12,
    stints: [
      { team: 'MIN', start: 2011, end: 2017, jersey: '9', games: 353 },
      { team: 'UTA', start: 2017, end: 2019, jersey: '3', games: 145 },
      { team: 'PHX', start: 2019, end: 2020, jersey: '11', games: 65 },
      { team: 'MIN', start: 2020, end: 2021, jersey: '9', games: 68 },
      { team: 'CLE', start: 2021, end: 2023, jersey: '3', games: 67 },
    ],
  },
  {
    name: 'Goran Dragic', position: 'PG', tier: 'HARD', draftedBy: 'SAS', draftYear: 2008, draftPick: '#45 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'PHX', start: 2008, end: 2011, jersey: '2', games: 183 },
      { team: 'HOU', start: 2011, end: 2012, jersey: '3', games: 88 },
      { team: 'PHX', start: 2012, end: 2015, jersey: '1', games: 205 },
      { team: 'MIA', start: 2015, end: 2021, jersey: '7', games: 391 },
      { team: 'TOR', start: 2021, end: 2022, jersey: '1', games: 5 },
      { team: 'BKN', start: 2022, end: 2022, jersey: '9', games: 16 },
      { team: 'CHI', start: 2022, end: 2023, jersey: '7', games: 51 },
      { team: 'MIL', start: 2023, end: 2023, jersey: '31', games: 7 },
    ],
  },
  {
    name: 'Harrison Barnes', position: 'SF', tier: 'HARD', draftedBy: 'GSW', draftYear: 2012, draftPick: '#7 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'GSW', start: 2012, end: 2016, jersey: '40', games: 307 },
      { team: 'DAL', start: 2016, end: 2019, jersey: '40', games: 205 },
      { team: 'SAC', start: 2019, end: 2024, jersey: '40', games: 399 },
      { team: 'SAS', start: 2024, end: 2026, jersey: '40', games: 130 },
    ],
  },
  {
    name: 'Clint Capela', position: 'C', tier: 'HARD', draftedBy: 'HOU', draftYear: 2014, draftPick: '#25 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'HOU', start: 2014, end: 2020, jersey: '15', games: 334 },
      { team: 'ATL', start: 2020, end: 2025, jersey: '15', games: 330 },
    ],
  },
  {
    name: 'Jonas Valanciunas', position: 'C', tier: 'HARD', draftedBy: 'TOR', draftYear: 2011, draftPick: '#5 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'TOR', start: 2012, end: 2019, jersey: '17', games: 470 },
      { team: 'MEM', start: 2019, end: 2021, jersey: '17', games: 151 },
      { team: 'NOP', start: 2021, end: 2024, jersey: '17', games: 235 },
      { team: 'WAS', start: 2024, end: 2025, jersey: '17', games: 49 },
      { team: 'SAC', start: 2025, end: 2025, jersey: '17', games: 32 },
    ],
  },
  {
    name: 'Steven Adams', position: 'C', tier: 'HARD', draftedBy: 'OKC', draftYear: 2013, draftPick: '#12 overall', oneTeamLifer: false, retired: false, seasons: 13,
    stints: [
      { team: 'OKC', start: 2013, end: 2020, jersey: '12', games: 530 },
      { team: 'NOP', start: 2020, end: 2021, jersey: '12', games: 58 },
      { team: 'MEM', start: 2021, end: 2023, jersey: '4', games: 118 },
      { team: 'HOU', start: 2024, end: 2026, jersey: '12', games: 85 },
    ],
  },
  {
    name: 'Norman Powell', position: 'SG', tier: 'HARD', draftedBy: 'MIL', draftYear: 2015, draftPick: '#46 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'TOR', start: 2015, end: 2021, jersey: '24', games: 349 },
      { team: 'POR', start: 2021, end: 2022, jersey: '24', games: 67 },
      { team: 'LAC', start: 2022, end: 2025, jersey: '24', games: 201 },
          { team: 'MIA', start: 2025, end: 2026, jersey: '24', games: 65 },
      { team: 'CHI', start: 2026, end: 2027, jersey: '24', games: 20 },
    ],
  },
  {
    name: 'Malcolm Brogdon', position: 'PG', tier: 'HARD', draftedBy: 'MIL', draftYear: 2016, draftPick: '#36 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'MIL', start: 2016, end: 2019, jersey: '13', games: 187 },
      { team: 'IND', start: 2019, end: 2022, jersey: '7', games: 146 },
      { team: 'BOS', start: 2022, end: 2023, jersey: '13', games: 67 },
      { team: 'POR', start: 2023, end: 2024, jersey: '11', games: 39 },
      { team: 'WAS', start: 2024, end: 2025, jersey: '15', games: 24 },
    ],
  },
  {
    name: 'Jordan Clarkson', position: 'SG', tier: 'HARD', draftedBy: 'WAS', draftYear: 2014, draftPick: '#46 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'LAL', start: 2014, end: 2018, jersey: '6', games: 273 },
      { team: 'CLE', start: 2018, end: 2019, jersey: '8', games: 138 },
      { team: 'UTA', start: 2019, end: 2025, jersey: '00', games: 342 },
          { team: 'NYK', start: 2025, end: 2027, jersey: '00', games: 65 },
    ],
  },
  {
    name: 'Gordon Hayward', position: 'SF', tier: 'HARD', draftedBy: 'UTA', draftYear: 2010, draftPick: '#9 overall', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'UTA', start: 2010, end: 2017, jersey: '20', games: 516 },
      { team: 'BOS', start: 2017, end: 2020, jersey: '20', games: 125 },
      { team: 'CHA', start: 2020, end: 2024, jersey: '20', games: 168 },
      { team: 'OKC', start: 2024, end: 2024, jersey: '33', games: 26 },
    ],
  },
  {
    name: 'Kemba Walker', position: 'PG', tier: 'HARD', draftedBy: 'CHA', draftYear: 2011, draftPick: '#9 overall', oneTeamLifer: false, retired: true, seasons: 12,
    stints: [
      { team: 'CHA', start: 2011, end: 2019, jersey: '15', games: 605 },
      { team: 'BOS', start: 2019, end: 2021, jersey: '8', games: 99 },
      { team: 'NYK', start: 2021, end: 2022, jersey: '8', games: 37 },
      { team: 'DAL', start: 2022, end: 2023, jersey: '34', games: 9 },
    ],
  },
  {
    name: 'Victor Oladipo', position: 'SG', tier: 'HARD', draftedBy: 'ORL', draftYear: 2013, draftPick: '#2 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'ORL', start: 2013, end: 2016, jersey: '5', games: 224 },
      { team: 'OKC', start: 2016, end: 2017, jersey: '5', games: 67 },
      { team: 'IND', start: 2017, end: 2021, jersey: '4', games: 139 },
      { team: 'HOU', start: 2021, end: 2021, jersey: '7', games: 20 },
      { team: 'MIA', start: 2021, end: 2023, jersey: '4', games: 54 },
    ],
  },
  {
    name: 'Myles Turner', position: 'C', tier: 'HARD', draftedBy: 'IND', draftYear: 2015, draftPick: '#11 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'IND', start: 2015, end: 2025, jersey: '33', games: 642 },
      { team: 'MIL', start: 2025, end: 2027, jersey: '33', games: 80 },
    ],
  },
  {
    name: 'Andre Miller', position: 'PG', tier: 'HARD', draftedBy: 'CLE', draftYear: 1999, draftPick: '#8 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'CLE', start: 1999, end: 2002, jersey: '24', games: 245 },
      { team: 'LAC', start: 2002, end: 2003, jersey: '24', games: 80 },
      { team: 'DEN', start: 2003, end: 2006, jersey: '24', games: 269 },
      { team: 'PHI', start: 2006, end: 2009, jersey: '7', games: 221 },
      { team: 'POR', start: 2009, end: 2011, jersey: '24', games: 163 },
      { team: 'DEN', start: 2011, end: 2014, jersey: '24', games: 178 },
      { team: 'WAS', start: 2014, end: 2015, jersey: '24', games: 79 },
      { team: 'SAC', start: 2015, end: 2015, jersey: '24', games: 30 },
      { team: 'MIN', start: 2015, end: 2016, jersey: '24', games: 26 },
      { team: 'SAS', start: 2016, end: 2016, jersey: '24', games: 13 },
    ],
  },
  {
    name: 'Boris Diaw', position: 'PF', tier: 'HARD', draftedBy: 'ATL', draftYear: 2003, draftPick: '#21 overall', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'ATL', start: 2003, end: 2005, jersey: '3', games: 142 },
      { team: 'PHX', start: 2005, end: 2008, jersey: '3', games: 258 },
      { team: 'CHA', start: 2008, end: 2012, jersey: '32', games: 248 },
      { team: 'SAS', start: 2012, end: 2016, jersey: '33', games: 331 },
      { team: 'UTA', start: 2016, end: 2017, jersey: '33', games: 73 },
    ],
  },
  {
    name: 'Metta World Peace', position: 'SF', tier: 'HARD', draftedBy: 'CHI', draftYear: 1999, draftPick: '#16 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'CHI', start: 1999, end: 2002, jersey: '15', games: 175 },
      { team: 'IND', start: 2002, end: 2006, jersey: '23', games: 194 },
      { team: 'SAC', start: 2006, end: 2008, jersey: '93', games: 167 },
      { team: 'HOU', start: 2008, end: 2009, jersey: '96', games: 69 },
      { team: 'LAL', start: 2009, end: 2013, jersey: '37', games: 298 },
      { team: 'NYK', start: 2013, end: 2014, jersey: '51', games: 29 },
      { team: 'LAL', start: 2015, end: 2017, jersey: '37', games: 60 },
    ],
  },
  {
    name: 'Shaun Livingston', position: 'PG', tier: 'HARD', draftedBy: 'LAC', draftYear: 2004, draftPick: '#4 overall', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'LAC', start: 2004, end: 2007, jersey: '14', games: 145 },
      { team: 'MIA', start: 2008, end: 2009, jersey: '14', games: 4 },
      { team: 'OKC', start: 2009, end: 2009, jersey: '14', games: 18 },
      { team: 'WAS', start: 2010, end: 2010, jersey: '14', games: 26 },
      { team: 'CHA', start: 2010, end: 2011, jersey: '2', games: 73 },
      { team: 'MIL', start: 2011, end: 2012, jersey: '11', games: 58 },
      { team: 'CLE', start: 2012, end: 2013, jersey: '14', games: 49 },
      { team: 'BKN', start: 2013, end: 2014, jersey: '14', games: 76 },
      { team: 'GSW', start: 2014, end: 2019, jersey: '34', games: 367 },
    ],
  },
  {
    name: 'J.R. Smith', position: 'SG', tier: 'HARD', draftedBy: 'NOP', draftYear: 2004, draftPick: '#18 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'NOP', start: 2004, end: 2006, jersey: '23', games: 131 },
      { team: 'DEN', start: 2006, end: 2011, jersey: '5', games: 372 },
      { team: 'NYK', start: 2012, end: 2015, jersey: '8', games: 213 },
      { team: 'CLE', start: 2015, end: 2018, jersey: '5', games: 255 },
      { team: 'LAL', start: 2020, end: 2020, jersey: '21', games: 6 },
    ],
  },
  {
    name: 'PJ Tucker', position: 'PF', tier: 'HARD', draftedBy: 'TOR', draftYear: 2006, draftPick: '#35 overall', oneTeamLifer: false, retired: false, seasons: 14,
    stints: [
      { team: 'TOR', start: 2006, end: 2007, jersey: '2', games: 17 },
      { team: 'PHX', start: 2012, end: 2017, jersey: '17', games: 377 },
      { team: 'HOU', start: 2017, end: 2021, jersey: '17', games: 268 },
      { team: 'MIL', start: 2021, end: 2021, jersey: '17', games: 20 },
      { team: 'MIA', start: 2021, end: 2022, jersey: '17', games: 71 },
      { team: 'PHI', start: 2022, end: 2023, jersey: '17', games: 78 },
      { team: 'LAC', start: 2023, end: 2024, jersey: '17', games: 28 },
    ],
  },
  {
    name: 'Boban Marjanovic', position: 'C', tier: 'HARD', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'SAS', start: 2015, end: 2016, jersey: '40', games: 54 },
      { team: 'DET', start: 2016, end: 2018, jersey: '51', games: 54 },
      { team: 'LAC', start: 2018, end: 2019, jersey: '51', games: 56 },
      { team: 'PHI', start: 2019, end: 2019, jersey: '51', games: 22 },
      { team: 'DAL', start: 2019, end: 2022, jersey: '51', games: 100 },
      { team: 'HOU', start: 2022, end: 2024, jersey: '51', games: 45 },
    ],
  },
  {
    name: 'Udonis Haslem', position: 'PF', tier: 'MEDIUM', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: true, retired: true, seasons: 20,
    stints: [{ team: 'MIA', start: 2003, end: 2023, jersey: '40', games: 879 }],
  },
  {
    name: 'Robert Horry', position: 'PF', tier: 'MEDIUM', draftedBy: 'HOU', draftYear: 1992, draftPick: '#11 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'HOU', start: 1992, end: 1996, jersey: '25', games: 295 },
      { team: 'PHX', start: 1996, end: 1997, jersey: '25', games: 32 },
      { team: 'LAL', start: 1997, end: 2003, jersey: '5', games: 448 },
      { team: 'SAS', start: 2003, end: 2008, jersey: '5', games: 332 },
    ],
  },
  {
    name: 'Steve Kerr', position: 'PG', tier: 'MEDIUM', draftedBy: 'PHX', draftYear: 1988, draftPick: '#50 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'PHX', start: 1988, end: 1989, jersey: '25', games: 26 },
      { team: 'CLE', start: 1989, end: 1992, jersey: '25', games: 169 },
      { team: 'ORL', start: 1992, end: 1993, jersey: '25', games: 47 },
      { team: 'CHI', start: 1993, end: 1998, jersey: '25', games: 378 },
      { team: 'SAS', start: 1998, end: 2001, jersey: '25', games: 147 },
      { team: 'POR', start: 2001, end: 2002, jersey: '25', games: 65 },
      { team: 'SAS', start: 2002, end: 2003, jersey: '25', games: 75 },
    ],
  },
  {
    name: 'Dikembe Mutombo', position: 'C', tier: 'MEDIUM', draftedBy: 'DEN', draftYear: 1991, draftPick: '#4 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'DEN', start: 1991, end: 1996, jersey: '55', games: 391 },
      { team: 'ATL', start: 1996, end: 2001, jersey: '55', games: 343 },
      { team: 'PHI', start: 2001, end: 2002, jersey: '55', games: 106 },
      { team: 'BKN', start: 2002, end: 2003, jersey: '55', games: 24, label: 'New Jersey Nets' },
      { team: 'NYK', start: 2003, end: 2004, jersey: '55', games: 65 },
      { team: 'HOU', start: 2004, end: 2009, jersey: '55', games: 267 },
    ],
  },
  {
    name: 'Alonzo Mourning', position: 'C', tier: 'MEDIUM', draftedBy: 'CHA', draftYear: 1992, draftPick: '#2 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'CHA', start: 1992, end: 1995, jersey: '33', games: 215 },
      { team: 'MIA', start: 1995, end: 2002, jersey: '33', games: 386 },
      { team: 'BKN', start: 2003, end: 2004, jersey: '33', games: 30, label: 'New Jersey Nets' },
      { team: 'MIA', start: 2005, end: 2007, jersey: '33', games: 207 },
    ],
  },
  {
    name: 'Grant Hill', position: 'SF', tier: 'MEDIUM', draftedBy: 'DET', draftYear: 1994, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'DET', start: 1994, end: 2000, jersey: '33', games: 435 },
      { team: 'ORL', start: 2000, end: 2007, jersey: '33', games: 200 },
      { team: 'PHX', start: 2007, end: 2012, jersey: '33', games: 362 },
      { team: 'LAC', start: 2012, end: 2013, jersey: '33', games: 29 },
    ],
  },
  {
    name: 'Chris Webber', position: 'PF', tier: 'MEDIUM', draftedBy: 'ORL', draftYear: 1993, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'GSW', start: 1993, end: 1994, jersey: '4', games: 76 },
      { team: 'WAS', start: 1994, end: 1998, jersey: '4', games: 212 },
      { team: 'SAC', start: 1998, end: 2005, jersey: '4', games: 377 },
      { team: 'PHI', start: 2005, end: 2007, jersey: '4', games: 114 },
      { team: 'DET', start: 2007, end: 2007, jersey: '84', games: 43 },
      { team: 'GSW', start: 2008, end: 2008, jersey: '4', games: 9 },
    ],
  },
  {
    name: 'Rasheed Wallace', position: 'PF', tier: 'MEDIUM', draftedBy: 'WAS', draftYear: 1995, draftPick: '#4 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'WAS', start: 1995, end: 1996, jersey: '30', games: 65 },
      { team: 'POR', start: 1996, end: 2004, jersey: '30', games: 544 },
      { team: 'ATL', start: 2004, end: 2004, jersey: '36', games: 1 },
      { team: 'DET', start: 2004, end: 2009, jersey: '30', games: 399 },
      { team: 'BOS', start: 2009, end: 2010, jersey: '30', games: 79 },
      { team: 'NYK', start: 2012, end: 2013, jersey: '36', games: 21 },
    ],
  },
  {
    name: 'Clyde Drexler', position: 'SG', tier: 'MEDIUM', draftedBy: 'POR', draftYear: 1983, draftPick: '#14 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'POR', start: 1983, end: 1995, jersey: '22', games: 867 },
      { team: 'HOU', start: 1995, end: 1998, jersey: '22', games: 219 },
    ],
  },
  {
    name: 'Dominique Wilkins', position: 'SF', tier: 'MEDIUM', draftedBy: 'UTA', draftYear: 1982, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 15,
    stints: [
      { team: 'ATL', start: 1982, end: 1994, jersey: '21', games: 882 },
      { team: 'LAC', start: 1994, end: 1994, jersey: '21', games: 25 },
      { team: 'BOS', start: 1994, end: 1995, jersey: '12', games: 77 },
      { team: 'SAS', start: 1996, end: 1997, jersey: '21', games: 63 },
      { team: 'ORL', start: 1999, end: 1999, jersey: '21', games: 27 },
    ],
  },
  {
    name: 'Gary Payton', position: 'PG', tier: 'MEDIUM', draftedBy: 'OKC', draftYear: 1990, draftPick: '#2 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'OKC', start: 1990, end: 2003, jersey: '20', games: 999, label: 'Seattle SuperSonics' },
      { team: 'MIL', start: 2003, end: 2003, jersey: '20', games: 28 },
      { team: 'LAL', start: 2003, end: 2004, jersey: '20', games: 82 },
      { team: 'BOS', start: 2004, end: 2005, jersey: '20', games: 77 },
      { team: 'MIA', start: 2005, end: 2007, jersey: '20', games: 149 },
    ],
  },
  {
    name: 'Patrick Ewing', position: 'C', tier: 'EASY', draftedBy: 'NYK', draftYear: 1985, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'NYK', start: 1985, end: 2000, jersey: '33', games: 1039 },
      { team: 'OKC', start: 2000, end: 2001, jersey: '33', games: 79, label: 'Seattle SuperSonics' },
      { team: 'ORL', start: 2001, end: 2002, jersey: '6', games: 65 },
    ],
  },
  {
    name: 'David Robinson', position: 'C', tier: 'EASY', draftedBy: 'SAS', draftYear: 1987, draftPick: '#1 overall', oneTeamLifer: true, retired: true, seasons: 14,
    stints: [{ team: 'SAS', start: 1989, end: 2003, jersey: '50', games: 987 }],
  },
  {
    name: 'Julius Erving', position: 'SF', tier: 'EASY', draftedBy: 'MIL', draftYear: 1972, draftPick: '#12 overall', oneTeamLifer: false, retired: true, seasons: 11,
    stints: [{ team: 'PHI', start: 1976, end: 1987, jersey: '6', games: 836 }],
  },
  {
    name: 'Moses Malone', position: 'C', tier: 'MEDIUM', draftedBy: null, draftYear: null, draftPick: 'ABA Draft', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'HOU', start: 1976, end: 1982, jersey: '24', games: 464 },
      { team: 'PHI', start: 1982, end: 1986, jersey: '2', games: 303 },
      { team: 'WAS', start: 1986, end: 1988, jersey: '4', games: 152 },
      { team: 'ATL', start: 1988, end: 1991, jersey: '2', games: 244 },
      { team: 'MIL', start: 1991, end: 1993, jersey: '8', games: 93 },
      { team: 'PHI', start: 1993, end: 1994, jersey: '2', games: 55 },
      { team: 'SAS', start: 1994, end: 1995, jersey: '2', games: 17 },
    ],
  },
  {
    name: 'Peja Stojakovic', position: 'SF', tier: 'HARD', draftedBy: 'SAC', draftYear: 1996, draftPick: '#14 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'SAC', start: 1998, end: 2006, jersey: '16', games: 518 },
      { team: 'IND', start: 2006, end: 2006, jersey: '16', games: 40 },
      { team: 'NOP', start: 2006, end: 2010, jersey: '16', games: 219 },
      { team: 'TOR', start: 2010, end: 2010, jersey: '16', games: 2 },
      { team: 'DAL', start: 2011, end: 2011, jersey: '16', games: 25 },
    ],
  },
  {
    name: 'Richard Jefferson', position: 'SF', tier: 'HARD', draftedBy: 'HOU', draftYear: 2001, draftPick: '#13 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'BKN', start: 2001, end: 2008, jersey: '24', games: 489, label: 'New Jersey Nets' },
      { team: 'MIL', start: 2008, end: 2009, jersey: '24', games: 82 },
      { team: 'SAS', start: 2009, end: 2012, jersey: '24', games: 203 },
      { team: 'GSW', start: 2012, end: 2013, jersey: '44', games: 56 },
      { team: 'UTA', start: 2013, end: 2014, jersey: '24', games: 82 },
      { team: 'DAL', start: 2014, end: 2015, jersey: '24', games: 74 },
      { team: 'CLE', start: 2015, end: 2017, jersey: '24', games: 153 },
      { team: 'DEN', start: 2017, end: 2018, jersey: '22', games: 20 },
    ],
  },
  {
    name: 'Kyle Korver', position: 'SG', tier: 'HARD', draftedBy: 'BKN', draftYear: 2003, draftPick: '#51 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'PHI', start: 2003, end: 2007, jersey: '26', games: 337 },
      { team: 'UTA', start: 2007, end: 2010, jersey: '26', games: 180 },
      { team: 'CHI', start: 2010, end: 2012, jersey: '26', games: 147 },
      { team: 'ATL', start: 2012, end: 2017, jersey: '26', games: 332 },
      { team: 'CLE', start: 2017, end: 2018, jersey: '26', games: 124 },
      { team: 'UTA', start: 2018, end: 2019, jersey: '26', games: 54 },
      { team: 'MIL', start: 2019, end: 2020, jersey: '26', games: 58 },
    ],
  },
  {
    name: 'DeAndre Jordan', position: 'C', tier: 'HARD', draftedBy: 'LAC', draftYear: 2008, draftPick: '#35 overall', oneTeamLifer: false, retired: false, seasons: 17,
    stints: [
      { team: 'LAC', start: 2008, end: 2018, jersey: '6', games: 750 },
      { team: 'DAL', start: 2018, end: 2019, jersey: '6', games: 50 },
      { team: 'NYK', start: 2019, end: 2019, jersey: '6', games: 19 },
      { team: 'BKN', start: 2019, end: 2021, jersey: '6', games: 113 },
      { team: 'LAL', start: 2021, end: 2022, jersey: '10', games: 32 },
      { team: 'PHI', start: 2022, end: 2022, jersey: '9', games: 16 },
      { team: 'DEN', start: 2022, end: 2025, jersey: '6', games: 105 },
    ],
  },
  {
    name: 'Patty Mills', position: 'PG', tier: 'HARD', draftedBy: 'POR', draftYear: 2009, draftPick: '#55 overall', oneTeamLifer: false, retired: false, seasons: 16,
    stints: [
      { team: 'POR', start: 2009, end: 2011, jersey: '8', games: 74 },
      { team: 'SAS', start: 2011, end: 2021, jersey: '8', games: 665 },
      { team: 'BKN', start: 2021, end: 2023, jersey: '8', games: 121 },
      { team: 'ATL', start: 2023, end: 2024, jersey: '8', games: 19 },
      { team: 'MIA', start: 2024, end: 2024, jersey: '88', games: 13 },
      { team: 'UTA', start: 2024, end: 2025, jersey: '8', games: 17 },
    ],
  },
  {
    name: 'Rudy Gay', position: 'SF', tier: 'HARD', draftedBy: 'HOU', draftYear: 2006, draftPick: '#8 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'MEM', start: 2006, end: 2013, jersey: '22', games: 479 },
      { team: 'TOR', start: 2013, end: 2013, jersey: '22', games: 51 },
      { team: 'SAC', start: 2013, end: 2017, jersey: '8', games: 223 },
      { team: 'SAS', start: 2017, end: 2021, jersey: '22', games: 256 },
      { team: 'UTA', start: 2021, end: 2023, jersey: '22', games: 111 },
    ],
  },
  {
    name: 'JaVale McGee', position: 'C', tier: 'HARD', draftedBy: 'WAS', draftYear: 2008, draftPick: '#18 overall', oneTeamLifer: false, retired: false, seasons: 16,
    stints: [
      { team: 'WAS', start: 2008, end: 2012, jersey: '34', games: 255 },
      { team: 'DEN', start: 2012, end: 2015, jersey: '34', games: 121 },
      { team: 'PHI', start: 2015, end: 2015, jersey: '1', games: 6 },
      { team: 'DAL', start: 2015, end: 2016, jersey: '11', games: 34 },
      { team: 'GSW', start: 2016, end: 2018, jersey: '1', games: 142 },
      { team: 'LAL', start: 2018, end: 2020, jersey: '7', games: 143 },
      { team: 'CLE', start: 2020, end: 2021, jersey: '6', games: 33 },
      { team: 'DEN', start: 2021, end: 2021, jersey: '34', games: 13 },
      { team: 'PHX', start: 2021, end: 2022, jersey: '00', games: 74 },
      { team: 'DAL', start: 2022, end: 2023, jersey: '00', games: 42 },
      { team: 'SAC', start: 2023, end: 2024, jersey: '00', games: 46 },
    ],
  },
  {
    name: 'Thaddeus Young', position: 'PF', tier: 'HARD', draftedBy: 'PHI', draftYear: 2007, draftPick: '#12 overall', oneTeamLifer: false, retired: false, seasons: 17,
    stints: [
      { team: 'PHI', start: 2007, end: 2014, jersey: '21', games: 516 },
      { team: 'MIN', start: 2014, end: 2015, jersey: '33', games: 48 },
      { team: 'BKN', start: 2015, end: 2016, jersey: '30', games: 101 },
      { team: 'IND', start: 2016, end: 2019, jersey: '21', games: 236 },
      { team: 'CHI', start: 2019, end: 2021, jersey: '21', games: 132 },
      { team: 'SAS', start: 2021, end: 2022, jersey: '30', games: 26 },
      { team: 'TOR', start: 2022, end: 2024, jersey: '21', games: 103 },
      { team: 'PHX', start: 2024, end: 2024, jersey: '30', games: 10 },
    ],
  },
  {
    name: 'Seth Curry', position: 'SG', tier: 'HARD', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'MEM', start: 2013, end: 2013, jersey: '30', games: 1 },
      { team: 'CLE', start: 2014, end: 2014, jersey: '30', games: 1 },
      { team: 'PHX', start: 2015, end: 2015, jersey: '30', games: 2 },
      { team: 'SAC', start: 2015, end: 2016, jersey: '30', games: 44 },
      { team: 'DAL', start: 2016, end: 2017, jersey: '30', games: 70 },
      { team: 'POR', start: 2018, end: 2019, jersey: '31', games: 74 },
      { team: 'DAL', start: 2019, end: 2020, jersey: '30', games: 64 },
      { team: 'PHI', start: 2020, end: 2022, jersey: '31', games: 102 },
      { team: 'BKN', start: 2022, end: 2023, jersey: '30', games: 80 },
      { team: 'DAL', start: 2023, end: 2024, jersey: '30', games: 36 },
      { team: 'CHA', start: 2024, end: 2025, jersey: '30', games: 76 },
    ],
  },
  {
    name: 'Bruce Brown', position: 'SG', tier: 'HARD', draftedBy: 'DET', draftYear: 2018, draftPick: '#42 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'DET', start: 2018, end: 2020, jersey: '6', games: 132 },
      { team: 'BKN', start: 2020, end: 2022, jersey: '1', games: 137 },
      { team: 'DEN', start: 2022, end: 2023, jersey: '11', games: 80 },
      { team: 'IND', start: 2023, end: 2024, jersey: '11', games: 33 },
      { team: 'TOR', start: 2024, end: 2025, jersey: '11', games: 52 },
      { team: 'NOP', start: 2025, end: 2025, jersey: '11', games: 25 },
          { team: 'DEN', start: 2025, end: 2026, jersey: '11', games: 55 },
    ],
  },
  {
    name: 'Derrick Favors', position: 'PF', tier: 'HARD', draftedBy: 'BKN', draftYear: 2010, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 12,
    stints: [
      { team: 'BKN', start: 2010, end: 2011, jersey: '14', games: 56, label: 'New Jersey Nets' },
      { team: 'UTA', start: 2011, end: 2019, jersey: '15', games: 576 },
      { team: 'NOP', start: 2019, end: 2020, jersey: '22', games: 51 },
      { team: 'UTA', start: 2020, end: 2021, jersey: '15', games: 68 },
      { team: 'OKC', start: 2021, end: 2022, jersey: '15', games: 39 },
    ],
  },
  {
    name: 'Buddy Hield', position: 'SG', tier: 'HARD', draftedBy: 'NOP', draftYear: 2016, draftPick: '#6 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'NOP', start: 2016, end: 2017, jersey: '24', games: 57 },
      { team: 'SAC', start: 2017, end: 2022, jersey: '24', games: 406 },
      { team: 'IND', start: 2022, end: 2024, jersey: '24', games: 158 },
      { team: 'PHI', start: 2024, end: 2024, jersey: '17', games: 32 },
      { team: 'GSW', start: 2024, end: 2026, jersey: '7', games: 120 },
          { team: 'ATL', start: 2026, end: 2026, jersey: '7', games: 20 },
      { team: 'CHI', start: 2026, end: 2027, jersey: '7', games: 15 },
    ],
  },
  {
    name: 'D\'Angelo Russell', position: 'PG', tier: 'MEDIUM', draftedBy: 'LAL', draftYear: 2015, draftPick: '#2 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'LAL', start: 2015, end: 2017, jersey: '1', games: 143 },
      { team: 'BKN', start: 2017, end: 2019, jersey: '1', games: 129 },
      { team: 'GSW', start: 2019, end: 2020, jersey: '0', games: 33 },
      { team: 'MIN', start: 2020, end: 2023, jersey: '0', games: 173 },
      { team: 'LAL', start: 2023, end: 2024, jersey: '1', games: 122 },
      { team: 'BKN', start: 2024, end: 2025, jersey: '1', games: 45 },
          { team: 'DAL', start: 2025, end: 2026, jersey: '1', games: 35 },
      { team: 'WAS', start: 2026, end: 2026, jersey: '1', games: 10 },
    ],
  },
  {
    name: 'Andre Kirilenko', position: 'SF', tier: 'HARD', draftedBy: 'UTA', draftYear: 1999, draftPick: '#24 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'UTA', start: 2001, end: 2011, jersey: '47', games: 681 },
      { team: 'MIN', start: 2012, end: 2013, jersey: '47', games: 64 },
      { team: 'BKN', start: 2013, end: 2014, jersey: '47', games: 52 },
    ],
  },
  {
    name: 'Joe Johnson', position: 'SG', tier: 'MEDIUM', draftedBy: 'BOS', draftYear: 2001, draftPick: '#10 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'BOS', start: 2001, end: 2002, jersey: '31', games: 48 },
      { team: 'PHX', start: 2002, end: 2005, jersey: '2', games: 273 },
      { team: 'ATL', start: 2005, end: 2012, jersey: '2', games: 508 },
      { team: 'BKN', start: 2012, end: 2016, jersey: '7', games: 288 },
      { team: 'MIA', start: 2016, end: 2016, jersey: '2', games: 24 },
      { team: 'UTA', start: 2016, end: 2018, jersey: '6', games: 110 },
      { team: 'HOU', start: 2018, end: 2018, jersey: '7', games: 23 },
      { team: 'BOS', start: 2021, end: 2021, jersey: '55', games: 1 },
    ],
  },
  {
    name: 'Shawn Marion', position: 'SF', tier: 'MEDIUM', draftedBy: 'PHX', draftYear: 1999, draftPick: '#9 overall', oneTeamLifer: false, retired: true, seasons: 16,
    stints: [
      { team: 'PHX', start: 1999, end: 2008, jersey: '31', games: 660 },
      { team: 'MIA', start: 2008, end: 2009, jersey: '7', games: 58 },
      { team: 'TOR', start: 2009, end: 2009, jersey: '31', games: 27 },
      { team: 'DAL', start: 2009, end: 2014, jersey: '0', games: 361 },
      { team: 'CLE', start: 2014, end: 2015, jersey: '31', games: 57 },
    ],
  },
  {
    name: 'Tyson Chandler', position: 'C', tier: 'HARD', draftedBy: 'LAC', draftYear: 2001, draftPick: '#2 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'CHI', start: 2001, end: 2006, jersey: '3', games: 324 },
      { team: 'NOP', start: 2006, end: 2009, jersey: '6', games: 197 },
      { team: 'CHA', start: 2009, end: 2010, jersey: '6', games: 51 },
      { team: 'DAL', start: 2010, end: 2011, jersey: '6', games: 74 },
      { team: 'NYK', start: 2011, end: 2014, jersey: '6', games: 183 },
      { team: 'DAL', start: 2014, end: 2015, jersey: '6', games: 75 },
      { team: 'PHX', start: 2015, end: 2018, jersey: '4', games: 166 },
      { team: 'LAL', start: 2018, end: 2019, jersey: '5', games: 48 },
      { team: 'HOU', start: 2019, end: 2020, jersey: '19', games: 26 },
    ],
  },
  {
    name: 'Baron Davis', position: 'PG', tier: 'HARD', draftedBy: 'CHA', draftYear: 1999, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'CHA', start: 1999, end: 2002, jersey: '1', games: 246 },
      { team: 'NOP', start: 2002, end: 2005, jersey: '1', games: 135 },
      { team: 'GSW', start: 2005, end: 2008, jersey: '5', games: 227 },
      { team: 'LAC', start: 2008, end: 2011, jersey: '1', games: 181 },
      { team: 'CLE', start: 2011, end: 2011, jersey: '85', games: 15 },
      { team: 'NYK', start: 2011, end: 2012, jersey: '85', games: 29 },
    ],
  },
  {
    name: 'Lamar Odom', position: 'PF', tier: 'MEDIUM', draftedBy: 'LAC', draftYear: 1999, draftPick: '#4 overall', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'LAC', start: 1999, end: 2003, jersey: '7', games: 225 },
      { team: 'MIA', start: 2003, end: 2004, jersey: '7', games: 80 },
      { team: 'LAL', start: 2004, end: 2011, jersey: '7', games: 519 },
      { team: 'DAL', start: 2011, end: 2012, jersey: '7', games: 50 },
      { team: 'LAC', start: 2012, end: 2013, jersey: '7', games: 82 },
    ],
  },
  {
    name: 'Deron Williams', position: 'PG', tier: 'HARD', draftedBy: 'UTA', draftYear: 2005, draftPick: '#3 overall', oneTeamLifer: false, retired: true, seasons: 12,
    stints: [
      { team: 'UTA', start: 2005, end: 2011, jersey: '8', games: 439 },
      { team: 'BKN', start: 2011, end: 2015, jersey: '8', games: 277 },
      { team: 'DAL', start: 2015, end: 2017, jersey: '8', games: 105 },
      { team: 'CLE', start: 2017, end: 2017, jersey: '31', games: 24 },
    ],
  },
  {
    name: 'Carlos Boozer', position: 'PF', tier: 'HARD', draftedBy: 'CLE', draftYear: 2002, draftPick: '#35 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'CLE', start: 2002, end: 2004, jersey: '1', games: 156 },
      { team: 'UTA', start: 2004, end: 2010, jersey: '5', games: 354 },
      { team: 'CHI', start: 2010, end: 2014, jersey: '5', games: 280 },
      { team: 'LAL', start: 2014, end: 2015, jersey: '5', games: 71 },
    ],
  },
  {
    name: 'Joakim Noah', position: 'C', tier: 'MEDIUM', draftedBy: 'CHI', draftYear: 2007, draftPick: '#9 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'CHI', start: 2007, end: 2016, jersey: '13', games: 572 },
      { team: 'NYK', start: 2016, end: 2018, jersey: '13', games: 53 },
      { team: 'MEM', start: 2018, end: 2019, jersey: '55', games: 42 },
      { team: 'LAC', start: 2020, end: 2020, jersey: '55', games: 5 },
    ],
  },
  {
    name: 'Zach Randolph', position: 'PF', tier: 'HARD', draftedBy: 'POR', draftYear: 2001, draftPick: '#19 overall', oneTeamLifer: false, retired: true, seasons: 17,
    stints: [
      { team: 'POR', start: 2001, end: 2007, jersey: '50', games: 387 },
      { team: 'NYK', start: 2007, end: 2008, jersey: '50', games: 80 },
      { team: 'LAC', start: 2008, end: 2009, jersey: '50', games: 39 },
      { team: 'MEM', start: 2009, end: 2017, jersey: '50', games: 551 },
      { team: 'SAC', start: 2017, end: 2018, jersey: '50', games: 59 },
    ],
  },
  {
    name: 'Jermaine O\'Neal', position: 'PF', tier: 'HARD', draftedBy: 'POR', draftYear: 1996, draftPick: '#17 overall', oneTeamLifer: false, retired: true, seasons: 18,
    stints: [
      { team: 'POR', start: 1996, end: 2000, jersey: '5', games: 211 },
      { team: 'IND', start: 2000, end: 2008, jersey: '7', games: 514 },
      { team: 'TOR', start: 2008, end: 2009, jersey: '6', games: 41 },
      { team: 'MIA', start: 2009, end: 2010, jersey: '7', games: 97 },
      { team: 'BOS', start: 2010, end: 2012, jersey: '7', games: 49 },
      { team: 'PHX', start: 2012, end: 2013, jersey: '20', games: 55 },
      { team: 'GSW', start: 2013, end: 2014, jersey: '7', games: 44 },
    ],
  },
  {
    name: 'Stephon Marbury', position: 'PG', tier: 'HARD', draftedBy: 'MIL', draftYear: 1996, draftPick: '#4 overall', oneTeamLifer: false, retired: true, seasons: 13,
    stints: [
      { team: 'MIN', start: 1996, end: 1999, jersey: '3', games: 167 },
      { team: 'BKN', start: 1999, end: 2001, jersey: '33', games: 172, label: 'New Jersey Nets' },
      { team: 'PHX', start: 2001, end: 2004, jersey: '3', games: 197 },
      { team: 'NYK', start: 2004, end: 2008, jersey: '3', games: 287 },
      { team: 'BOS', start: 2009, end: 2009, jersey: '8', games: 23 },
    ],
  },
  {
    name: 'Gilbert Arenas', position: 'PG', tier: 'MEDIUM', draftedBy: 'GSW', draftYear: 2001, draftPick: '#31 overall', oneTeamLifer: false, retired: true, seasons: 11,
    stints: [
      { team: 'GSW', start: 2001, end: 2003, jersey: '0', games: 129 },
      { team: 'WAS', start: 2003, end: 2010, jersey: '0', games: 357 },
      { team: 'ORL', start: 2010, end: 2011, jersey: '1', games: 49 },
      { team: 'MEM', start: 2012, end: 2012, jersey: '10', games: 17 },
    ],
  },
  {
    name: 'John Wall', position: 'PG', tier: 'MEDIUM', draftedBy: 'WAS', draftYear: 2010, draftPick: '#1 overall', oneTeamLifer: false, retired: true, seasons: 11,
    stints: [
      { team: 'WAS', start: 2010, end: 2019, jersey: '2', games: 573 },
      { team: 'HOU', start: 2020, end: 2021, jersey: '1', games: 40 },
      { team: 'LAC', start: 2022, end: 2023, jersey: '11', games: 34 },
    ],
  },
  {
    name: 'Amar\'e Stoudemire', position: 'PF', tier: 'MEDIUM', draftedBy: 'PHX', draftYear: 2002, draftPick: '#9 overall', oneTeamLifer: false, retired: true, seasons: 14,
    stints: [
      { team: 'PHX', start: 2002, end: 2010, jersey: '1', games: 516 },
      { team: 'NYK', start: 2010, end: 2015, jersey: '1', games: 255 },
      { team: 'DAL', start: 2015, end: 2015, jersey: '1', games: 23 },
      { team: 'MIA', start: 2015, end: 2016, jersey: '5', games: 52 },
    ],
  },
  {
    name: 'Jason Terry', position: 'SG', tier: 'HARD', draftedBy: 'ATL', draftYear: 1999, draftPick: '#10 overall', oneTeamLifer: false, retired: true, seasons: 19,
    stints: [
      { team: 'ATL', start: 1999, end: 2004, jersey: '31', games: 403 },
      { team: 'DAL', start: 2004, end: 2012, jersey: '31', games: 619 },
      { team: 'BOS', start: 2012, end: 2013, jersey: '4', games: 79 },
      { team: 'BKN', start: 2013, end: 2014, jersey: '31', games: 35 },
      { team: 'HOU', start: 2014, end: 2016, jersey: '31', games: 149 },
      { team: 'MIL', start: 2016, end: 2018, jersey: '3', games: 125 },
    ],
  },
  {
    name: 'Kyle Kuzma', position: 'PF', tier: 'MEDIUM', draftedBy: 'BKN', draftYear: 2017, draftPick: '#27 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'LAL', start: 2017, end: 2021, jersey: '0', games: 276 },
      { team: 'WAS', start: 2021, end: 2025, jersey: '33', games: 242 },
      { team: 'MIL', start: 2025, end: 2026, jersey: '18', games: 65 },
    ],
  },
  {
    name: 'Alex Caruso', position: 'PG', tier: 'MEDIUM', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'LAL', start: 2017, end: 2021, jersey: '4', games: 184 },
      { team: 'CHI', start: 2021, end: 2024, jersey: '6', games: 179 },
      { team: 'OKC', start: 2024, end: 2026, jersey: '9', games: 95 },
    ],
  },
  {
    name: 'Naz Reid', position: 'C', tier: 'MEDIUM', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'MIN', start: 2019, end: 2026, jersey: '11', games: 410 },
      { team: 'CHA', start: 2026, end: 2027, jersey: '11', games: 20 },
    ],
  },
  {
    name: 'Fred VanVleet', position: 'PG', tier: 'MEDIUM', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'TOR', start: 2016, end: 2023, jersey: '23', games: 417 },
      { team: 'HOU', start: 2023, end: 2026, jersey: '5', games: 170 },
    ],
  },
  {
    name: 'RJ Barrett', position: 'SF', tier: 'MEDIUM', draftedBy: 'NYK', draftYear: 2019, draftPick: '#3 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'NYK', start: 2019, end: 2023, jersey: '9', games: 297 },
      { team: 'TOR', start: 2023, end: 2026, jersey: '9', games: 145 },
    ],
  },
  {
    name: 'Austin Reaves', position: 'SG', tier: 'MEDIUM', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'LAL', start: 2021, end: 2026, jersey: '15', games: 315 }],
  },
  {
    name: 'Dillon Brooks', position: 'SF', tier: 'HARD', draftedBy: 'HOU', draftYear: 2017, draftPick: '#45 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'MEM', start: 2017, end: 2023, jersey: '24', games: 345 },
      { team: 'HOU', start: 2023, end: 2025, jersey: '9', games: 147 },
          { team: 'PHX', start: 2025, end: 2027, jersey: '9', games: 80 },
    ],
  },
  {
    name: 'Marcus Smart', position: 'PG', tier: 'MEDIUM', draftedBy: 'BOS', draftYear: 2014, draftPick: '#6 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'BOS', start: 2014, end: 2023, jersey: '36', games: 581 },
      { team: 'MEM', start: 2023, end: 2025, jersey: '36', games: 39 },
      { team: 'WAS', start: 2025, end: 2025, jersey: '36', games: 15 },
          { team: 'LAL', start: 2025, end: 2026, jersey: '36', games: 50 },
      { team: 'HOU', start: 2026, end: 2027, jersey: '36', games: 20 },
    ],
  },
  {
    name: 'Josh Hart', position: 'SG', tier: 'MEDIUM', draftedBy: 'UTA', draftYear: 2017, draftPick: '#30 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'LAL', start: 2017, end: 2019, jersey: '3', games: 130 },
      { team: 'NOP', start: 2019, end: 2022, jersey: '3', games: 153 },
      { team: 'POR', start: 2022, end: 2023, jersey: '11', games: 64 },
      { team: 'NYK', start: 2023, end: 2026, jersey: '3', games: 210 },
    ],
  },
  {
    name: 'Bobby Portis', position: 'PF', tier: 'HARD', draftedBy: 'CHI', draftYear: 2015, draftPick: '#22 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'CHI', start: 2015, end: 2019, jersey: '5', games: 221 },
      { team: 'WAS', start: 2019, end: 2019, jersey: '5', games: 28 },
      { team: 'NYK', start: 2019, end: 2020, jersey: '1', games: 66 },
      { team: 'MIL', start: 2020, end: 2026, jersey: '9', games: 340 },
          { team: 'MIA', start: 2026, end: 2027, jersey: '9', games: 20 },
    ],
  },
  {
    name: 'Kelly Oubre Jr.', position: 'SF', tier: 'HARD', draftedBy: 'ATL', draftYear: 2015, draftPick: '#15 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'WAS', start: 2015, end: 2018, jersey: '12', games: 251 },
      { team: 'PHX', start: 2018, end: 2020, jersey: '3', games: 96 },
      { team: 'GSW', start: 2020, end: 2021, jersey: '12', games: 55 },
      { team: 'CHA', start: 2021, end: 2023, jersey: '12', games: 124 },
      { team: 'PHI', start: 2023, end: 2026, jersey: '9', games: 165 },
          { team: 'IND', start: 2026, end: 2027, jersey: '9', games: 20 },
    ],
  },
  {
    name: 'Evan Fournier', position: 'SG', tier: 'HARD', draftedBy: 'DEN', draftYear: 2012, draftPick: '#20 overall', oneTeamLifer: false, retired: true, seasons: 12,
    stints: [
      { team: 'DEN', start: 2012, end: 2014, jersey: '94', games: 114 },
      { team: 'ORL', start: 2014, end: 2021, jersey: '10', games: 435 },
      { team: 'BOS', start: 2021, end: 2021, jersey: '94', games: 16 },
      { team: 'NYK', start: 2021, end: 2024, jersey: '13', games: 110 },
      { team: 'DET', start: 2024, end: 2024, jersey: '31', games: 29 },
    ],
  },
  {
    name: 'Joe Ingles', position: 'SF', tier: 'HARD', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'UTA', start: 2014, end: 2022, jersey: '2', games: 590 },
      { team: 'MIL', start: 2022, end: 2023, jersey: '7', games: 46 },
      { team: 'ORL', start: 2023, end: 2024, jersey: '7', games: 68 },
      { team: 'MIN', start: 2024, end: 2026, jersey: '7', games: 45 },
    ],
  },
  {
    name: 'Jordan Poole', position: 'SG', tier: 'MEDIUM', draftedBy: 'GSW', draftYear: 2019, draftPick: '#28 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'GSW', start: 2019, end: 2023, jersey: '3', games: 266 },
      { team: 'WAS', start: 2023, end: 2025, jersey: '13', games: 146 },
          { team: 'NOP', start: 2025, end: 2026, jersey: '13', games: 75 },
      { team: 'BKN', start: 2026, end: 2027, jersey: '13', games: 10 },
    ],
  },
  {
    name: 'Bojan Bogdanovic', position: 'SF', tier: 'HARD', draftedBy: 'MIA', draftYear: 2011, draftPick: '#31 overall', oneTeamLifer: false, retired: true, seasons: 10,
    stints: [
      { team: 'BKN', start: 2014, end: 2017, jersey: '44', games: 212 },
      { team: 'WAS', start: 2017, end: 2017, jersey: '44', games: 26 },
      { team: 'IND', start: 2017, end: 2019, jersey: '44', games: 161 },
      { team: 'UTA', start: 2019, end: 2022, jersey: '44', games: 204 },
      { team: 'DET', start: 2022, end: 2024, jersey: '44', games: 87 },
      { team: 'NYK', start: 2024, end: 2024, jersey: '44', games: 29 },
    ],
  },
  {
    name: 'Gary Harris', position: 'SG', tier: 'HARD', draftedBy: 'CHI', draftYear: 2014, draftPick: '#19 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'DEN', start: 2014, end: 2021, jersey: '14', games: 387 },
      { team: 'ORL', start: 2021, end: 2025, jersey: '14', games: 219 },
          { team: 'MIL', start: 2025, end: 2027, jersey: '14', games: 55 },
    ],
  },
  {
    name: 'Jerami Grant', position: 'PF', tier: 'HARD', draftedBy: 'PHI', draftYear: 2014, draftPick: '#39 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'PHI', start: 2014, end: 2016, jersey: '39', games: 144 },
      { team: 'OKC', start: 2016, end: 2019, jersey: '9', games: 239 },
      { team: 'DEN', start: 2019, end: 2020, jersey: '9', games: 71 },
      { team: 'DET', start: 2020, end: 2022, jersey: '9', games: 101 },
      { team: 'POR', start: 2022, end: 2026, jersey: '9', games: 200 },
          { team: 'MEM', start: 2026, end: 2027, jersey: '9', games: 20 },
    ],
  },
  {
    name: 'Jusuf Nurkic', position: 'C', tier: 'HARD', draftedBy: 'CHI', draftYear: 2014, draftPick: '#16 overall', oneTeamLifer: false, retired: false, seasons: 12,
    stints: [
      { team: 'DEN', start: 2014, end: 2017, jersey: '23', games: 139 },
      { team: 'POR', start: 2017, end: 2023, jersey: '27', games: 325 },
      { team: 'PHX', start: 2023, end: 2025, jersey: '20', games: 101 },
      { team: 'CHA', start: 2025, end: 2026, jersey: '11', games: 40 },
    ],
  },
  {
    name: 'Derrick Jones Jr.', position: 'SF', tier: 'HARD', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'PHX', start: 2016, end: 2017, jersey: '10', games: 38 },
      { team: 'MIA', start: 2017, end: 2020, jersey: '5', games: 133 },
      { team: 'POR', start: 2020, end: 2021, jersey: '55', games: 58 },
      { team: 'CHI', start: 2021, end: 2023, jersey: '5', games: 115 },
      { team: 'DAL', start: 2023, end: 2024, jersey: '55', games: 76 },
      { team: 'LAC', start: 2024, end: 2026, jersey: '55', games: 110 },
          { team: 'DEN', start: 2026, end: 2027, jersey: '55', games: 8 },
    ],
  },
  {
    name: 'Malik Beasley', position: 'SG', tier: 'HARD', draftedBy: 'DEN', draftYear: 2016, draftPick: '#19 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'DEN', start: 2016, end: 2020, jersey: '25', games: 206 },
      { team: 'MIN', start: 2020, end: 2022, jersey: '5', games: 130 },
      { team: 'UTA', start: 2022, end: 2023, jersey: '5', games: 55 },
      { team: 'LAL', start: 2023, end: 2023, jersey: '5', games: 26 },
      { team: 'MIL', start: 2023, end: 2024, jersey: '5', games: 79 },
      { team: 'DET', start: 2024, end: 2025, jersey: '5', games: 82 },
    ],
  },
  {
    name: 'Terry Rozier', position: 'PG', tier: 'HARD', draftedBy: 'BOS', draftYear: 2015, draftPick: '#16 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'BOS', start: 2015, end: 2019, jersey: '12', games: 272 },
      { team: 'CHA', start: 2019, end: 2024, jersey: '3', games: 298 },
      { team: 'MIA', start: 2024, end: 2026, jersey: '2', games: 100 },
    ],
  },
  {
    name: 'Ivica Zubac', position: 'C', tier: 'MEDIUM', draftedBy: 'LAL', draftYear: 2016, draftPick: '#32 overall', oneTeamLifer: false, retired: false, seasons: 10,
    stints: [
      { team: 'LAL', start: 2016, end: 2019, jersey: '40', games: 114 },
      { team: 'LAC', start: 2019, end: 2026, jersey: '40', games: 490 },
          { team: 'IND', start: 2026, end: 2027, jersey: '40', games: 25 },
    ],
  },
  {
    name: 'Bogdan Bogdanovic', position: 'SG', tier: 'HARD', draftedBy: 'PHX', draftYear: 2014, draftPick: '#27 overall', oneTeamLifer: false, retired: false, seasons: 9,
    stints: [
      { team: 'SAC', start: 2017, end: 2020, jersey: '8', games: 209 },
      { team: 'ATL', start: 2020, end: 2025, jersey: '13', games: 264 },
      { team: 'LAC', start: 2025, end: 2026, jersey: '10', games: 60 },
    ],
  },
  {
    name: 'P.J. Washington', position: 'PF', tier: 'HARD', draftedBy: 'CHA', draftYear: 2019, draftPick: '#12 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'CHA', start: 2019, end: 2024, jersey: '25', games: 304 },
      { team: 'DAL', start: 2024, end: 2026, jersey: '25', games: 120 },
    ],
  },
  {
    name: 'Anfernee Simons', position: 'PG', tier: 'MEDIUM', draftedBy: 'POR', draftYear: 2018, draftPick: '#24 overall', oneTeamLifer: false, retired: false, seasons: 8,
    stints: [
      { team: 'POR', start: 2018, end: 2025, jersey: '1', games: 389 },
      { team: 'BOS', start: 2025, end: 2026, jersey: '1', games: 40 },
      { team: 'CHI', start: 2026, end: 2026, jersey: '1', games: 25 },
      { team: 'PHI', start: 2026, end: 2027, jersey: '1', games: 20 },
    ],
  },
  {
    name: 'Coby White', position: 'PG', tier: 'MEDIUM', draftedBy: 'CHI', draftYear: 2019, draftPick: '#7 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'CHI', start: 2019, end: 2026, jersey: '0', games: 420 },
      { team: 'CHA', start: 2026, end: 2027, jersey: '0', games: 35 },
    ],
  },
  {
    name: 'Devin Vassell', position: 'SG', tier: 'HARD', draftedBy: 'SAS', draftYear: 2020, draftPick: '#11 overall', oneTeamLifer: true, retired: false, seasons: 6,
    stints: [{ team: 'SAS', start: 2020, end: 2026, jersey: '24', games: 310 }],
  },
  {
    name: 'Keldon Johnson', position: 'SF', tier: 'HARD', draftedBy: 'SAS', draftYear: 2019, draftPick: '#29 overall', oneTeamLifer: true, retired: false, seasons: 7,
    stints: [{ team: 'SAS', start: 2019, end: 2026, jersey: '3', games: 400 }],
  },
  {
    name: 'Jonathan Isaac', position: 'PF', tier: 'HARD', draftedBy: 'ORL', draftYear: 2017, draftPick: '#6 overall', oneTeamLifer: true, retired: false, seasons: 8,
    stints: [{ team: 'ORL', start: 2017, end: 2026, jersey: '1', games: 270 }],
  },
  {
    name: 'Herbert Jones', position: 'SF', tier: 'HARD', draftedBy: 'NOP', draftYear: 2021, draftPick: '#35 overall', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'NOP', start: 2021, end: 2026, jersey: '2', games: 260 }],
  },
  {
    name: 'Trey Murphy III', position: 'SF', tier: 'HARD', draftedBy: 'MEM', draftYear: 2021, draftPick: '#17 overall', oneTeamLifer: false, retired: false, seasons: 5,
    stints: [
      { team: 'NOP', start: 2021, end: 2026, jersey: '25', games: 270 },
      { team: 'BKN', start: 2026, end: 2027, jersey: '25', games: 10 },
    ],
  },
  {
    name: 'Amen Thompson', position: 'SF', tier: 'MEDIUM', draftedBy: 'HOU', draftYear: 2023, draftPick: '#4 overall', oneTeamLifer: true, retired: false, seasons: 3,
    stints: [{ team: 'HOU', start: 2023, end: 2026, jersey: '1', games: 190 }],
  },
  {
    name: 'Jalen Green', position: 'SG', tier: 'MEDIUM', draftedBy: 'HOU', draftYear: 2021, draftPick: '#2 overall', oneTeamLifer: false, retired: false, seasons: 5,
    stints: [
      { team: 'HOU', start: 2021, end: 2025, jersey: '4', games: 307 },
      { team: 'PHX', start: 2025, end: 2027, jersey: '4', games: 80 },
    ],
  },
  {
    name: 'Brandon Miller', position: 'SF', tier: 'MEDIUM', draftedBy: 'CHA', draftYear: 2023, draftPick: '#2 overall', oneTeamLifer: true, retired: false, seasons: 3,
    stints: [{ team: 'CHA', start: 2023, end: 2026, jersey: '24', games: 165 }],
  },
  {
    name: 'Michael Porter Jr.', position: 'SF', tier: 'MEDIUM', draftedBy: 'DEN', draftYear: 2018, draftPick: '#14 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'DEN', start: 2019, end: 2025, jersey: '1', games: 345 },
      { team: 'BKN', start: 2025, end: 2026, jersey: '1', games: 70 },
      { team: 'NOP', start: 2026, end: 2027, jersey: '1', games: 10 },
    ],
  },
  {
    name: 'Desmond Bane', position: 'SG', tier: 'MEDIUM', draftedBy: 'BOS', draftYear: 2020, draftPick: '#30 overall', oneTeamLifer: false, retired: false, seasons: 6,
    stints: [
      { team: 'MEM', start: 2020, end: 2025, jersey: '22', games: 313 },
      { team: 'ORL', start: 2025, end: 2027, jersey: '22', games: 80 },
    ],
  },
  {
    name: 'Luguentz Dort', position: 'SG', tier: 'HARD', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: true, retired: false, seasons: 7,
    stints: [{ team: 'OKC', start: 2019, end: 2026, jersey: '5', games: 390 }],
  },
  {
    name: 'Nic Claxton', position: 'C', tier: 'HARD', draftedBy: 'BKN', draftYear: 2019, draftPick: '#31 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'BKN', start: 2019, end: 2026, jersey: '33', games: 340 },
      { team: 'CHI', start: 2026, end: 2027, jersey: '33', games: 20 },
    ],
  },
  {
    name: 'Mitchell Robinson', position: 'C', tier: 'HARD', draftedBy: 'NYK', draftYear: 2018, draftPick: '#36 overall', oneTeamLifer: true, retired: false, seasons: 8,
    stints: [{ team: 'NYK', start: 2018, end: 2026, jersey: '23', games: 370 }],
  },
  {
    name: 'Andrew Nembhard', position: 'PG', tier: 'HARD', draftedBy: 'IND', draftYear: 2022, draftPick: '#31 overall', oneTeamLifer: true, retired: false, seasons: 4,
    stints: [{ team: 'IND', start: 2022, end: 2026, jersey: '2', games: 245 }],
  },
  {
    name: 'Payton Pritchard', position: 'PG', tier: 'HARD', draftedBy: 'BOS', draftYear: 2020, draftPick: '#26 overall', oneTeamLifer: true, retired: false, seasons: 6,
    stints: [{ team: 'BOS', start: 2020, end: 2026, jersey: '11', games: 380 }],
  },
  {
    name: 'Kevon Looney', position: 'C', tier: 'HARD', draftedBy: 'GSW', draftYear: 2015, draftPick: '#30 overall', oneTeamLifer: false, retired: false, seasons: 11,
    stints: [
      { team: 'GSW', start: 2015, end: 2025, jersey: '5', games: 599 },
      { team: 'NOP', start: 2025, end: 2026, jersey: '5', games: 55 },
      { team: 'LAL', start: 2026, end: 2027, jersey: '5', games: 20 },
    ],
  },
  {
    name: 'Sam Hauser', position: 'SF', tier: 'HARD', draftedBy: null, draftYear: null, draftPick: 'Undrafted', oneTeamLifer: true, retired: false, seasons: 5,
    stints: [{ team: 'BOS', start: 2021, end: 2026, jersey: '30', games: 270 }],
  },
  {
    name: 'Christian Braun', position: 'SG', tier: 'HARD', draftedBy: 'DEN', draftYear: 2022, draftPick: '#21 overall', oneTeamLifer: true, retired: false, seasons: 4,
    stints: [{ team: 'DEN', start: 2022, end: 2026, jersey: '0', games: 260 }],
  },
  {
    name: 'Jaden McDaniels', position: 'SF', tier: 'HARD', draftedBy: 'LAL', draftYear: 2020, draftPick: '#28 overall', oneTeamLifer: true, retired: false, seasons: 6,
    stints: [{ team: 'MIN', start: 2020, end: 2026, jersey: '3', games: 390 }],
  },
  {
    name: 'Rui Hachimura', position: 'PF', tier: 'MEDIUM', draftedBy: 'WAS', draftYear: 2019, draftPick: '#9 overall', oneTeamLifer: false, retired: false, seasons: 7,
    stints: [
      { team: 'WAS', start: 2019, end: 2023, jersey: '8', games: 177 },
      { team: 'LAL', start: 2023, end: 2026, jersey: '28', games: 185 },
          { team: 'LAC', start: 2026, end: 2026, jersey: '28', games: 15 },
      { team: 'DEN', start: 2026, end: 2027, jersey: '28', games: 8 },
    ],
  },
  {
    name: 'Deni Avdija', position: 'SF', tier: 'HARD', draftedBy: 'WAS', draftYear: 2020, draftPick: '#9 overall', oneTeamLifer: false, retired: false, seasons: 6,
    stints: [
      { team: 'WAS', start: 2020, end: 2024, jersey: '9', games: 287 },
      { team: 'POR', start: 2024, end: 2026, jersey: '8', games: 130 },
    ],
  },
];

export const NBA_STARTING_FIVES: readonly NbaStartingFiveEntry[] = [
  { team: 'CHI', seasonLabel: '1995–96', year: 1996, note: '72–10 NBA Champions', starters: ['Ron Harper', 'Michael Jordan', 'Scottie Pippen', 'Dennis Rodman', 'Luc Longley'], tier: 'EASY' },
  { team: 'LAL', seasonLabel: '2000–01', year: 2001, note: '15–1 Playoff Run Champions', starters: ['Derek Fisher', 'Kobe Bryant', 'Rick Fox', 'Horace Grant', "Shaquille O'Neal"], tier: 'EASY' },
  { team: 'BOS', seasonLabel: '2007–08', year: 2008, note: 'Big Three NBA Champions', starters: ['Rajon Rondo', 'Ray Allen', 'Paul Pierce', 'Kevin Garnett', 'Kendrick Perkins'], tier: 'EASY' },
  { team: 'MIA', seasonLabel: '2012–13', year: 2013, note: '27-Game Win Streak Champions', starters: ['Mario Chalmers', 'Dwyane Wade', 'LeBron James', 'Udonis Haslem', 'Chris Bosh'], tier: 'EASY' },
  { team: 'GSW', seasonLabel: '2016–17', year: 2017, note: '16–1 Playoff Champions', starters: ['Stephen Curry', 'Klay Thompson', 'Kevin Durant', 'Draymond Green', 'Zaza Pachulia'], tier: 'EASY' },
  { team: 'CLE', seasonLabel: '2015–16', year: 2016, note: '3–1 Finals Comeback Champions', starters: ['Kyrie Irving', 'J.R. Smith', 'LeBron James', 'Kevin Love', 'Tristan Thompson'], tier: 'EASY' },
  { team: 'SAS', seasonLabel: '2013–14', year: 2014, note: 'Beautiful Game Champions', starters: ['Tony Parker', 'Danny Green', 'Kawhi Leonard', 'Tim Duncan', 'Tiago Splitter'], tier: 'EASY' },
  { team: 'TOR', seasonLabel: '2018–19', year: 2019, note: 'First Canadian NBA Champions', starters: ['Kyle Lowry', 'Danny Green', 'Kawhi Leonard', 'Pascal Siakam', 'Marc Gasol'], tier: 'EASY' },
  { team: 'LAL', seasonLabel: '2019–20', year: 2020, note: 'Orlando Bubble Champions', starters: ['LeBron James', 'Kentavious Caldwell-Pope', 'Danny Green', 'Anthony Davis', 'JaVale McGee'], tier: 'EASY' },
  { team: 'MIL', seasonLabel: '2020–21', year: 2021, note: 'First Title in 50 Years', starters: ['Jrue Holiday', 'Khris Middleton', 'P.J. Tucker', 'Giannis Antetokounmpo', 'Brook Lopez'], tier: 'EASY' },
  { team: 'GSW', seasonLabel: '2021–22', year: 2022, note: 'Dynasty 4th Championship', starters: ['Stephen Curry', 'Klay Thompson', 'Andrew Wiggins', 'Draymond Green', 'Kevon Looney'], tier: 'EASY' },
  { team: 'DEN', seasonLabel: '2022–23', year: 2023, note: 'First Franchise Championship', starters: ['Jamal Murray', 'Kentavious Caldwell-Pope', 'Michael Porter Jr.', 'Aaron Gordon', 'Nikola Jokic'], tier: 'EASY' },
  { team: 'BOS', seasonLabel: '2023–24', year: 2024, note: '18th Championship Banner', starters: ['Jrue Holiday', 'Derrick White', 'Jaylen Brown', 'Jayson Tatum', 'Kristaps Porzingis'], tier: 'EASY' },
  { team: 'OKC', seasonLabel: '2024–25', year: 2025, note: 'Youngest Modern Champions', starters: ['Shai Gilgeous-Alexander', 'Luguentz Dort', 'Jalen Williams', 'Chet Holmgren', 'Isaiah Hartenstein'], tier: 'EASY' },
  { team: 'DET', seasonLabel: '2003–04', year: 2004, note: 'Goin\' to Work Champions', starters: ['Chauncey Billups', 'Richard Hamilton', 'Tayshaun Prince', 'Rasheed Wallace', 'Ben Wallace'], tier: 'MEDIUM' },
  { team: 'DAL', seasonLabel: '2010–11', year: 2011, note: 'First Franchise Championship', starters: ['Jason Kidd', 'DeShawn Stevenson', 'Shawn Marion', 'Dirk Nowitzki', 'Tyson Chandler'], tier: 'MEDIUM' },
  { team: 'MIA', seasonLabel: '2005–06', year: 2006, note: 'First Franchise Championship', starters: ['Jason Williams', 'Dwyane Wade', 'Antoine Walker', 'Udonis Haslem', "Shaquille O'Neal"], tier: 'MEDIUM' },
  { team: 'LAL', seasonLabel: '2009–10', year: 2010, note: 'Game 7 Finals Champions', starters: ['Derek Fisher', 'Kobe Bryant', 'Metta World Peace', 'Pau Gasol', 'Andrew Bynum'], tier: 'MEDIUM' },
  { team: 'GSW', seasonLabel: '2014–15', year: 2015, note: 'First Splash-Era Championship', starters: ['Stephen Curry', 'Klay Thompson', 'Harrison Barnes', 'Draymond Green', 'Andrew Bogut'], tier: 'MEDIUM' },
  { team: 'OKC', seasonLabel: '2011–12', year: 2012, note: 'Young Finals Contender Core', starters: ['Russell Westbrook', 'Thabo Sefolosha', 'Kevin Durant', 'Serge Ibaka', 'Kendrick Perkins'], tier: 'MEDIUM' },
  { team: 'HOU', seasonLabel: '2017–18', year: 2018, note: '65-Win Western Top Seed', starters: ['Chris Paul', 'James Harden', 'Trevor Ariza', 'P.J. Tucker', 'Clint Capela'], tier: 'MEDIUM' },
  { team: 'BOS', seasonLabel: '1985–86', year: 1986, note: '40–1 Home Record Champions', starters: ['Dennis Johnson', 'Danny Ainge', 'Larry Bird', 'Kevin McHale', 'Robert Parish'], tier: 'MEDIUM' },
  { team: 'LAL', seasonLabel: '1986–87', year: 1987, note: 'Peak Showtime Era Champions', starters: ['Magic Johnson', 'Byron Scott', 'James Worthy', 'A.C. Green', 'Kareem Abdul-Jabbar'], tier: 'MEDIUM' },
  { team: 'SAC', seasonLabel: '2001–02', year: 2002, note: '61-Win Greatest Show on Court', starters: ['Mike Bibby', 'Doug Christie', 'Peja Stojakovic', 'Chris Webber', 'Vlade Divac'], tier: 'HARD' },
  { team: 'PHX', seasonLabel: '2004–05', year: 2005, note: 'Seven Seconds or Less Era', starters: ['Steve Nash', 'Joe Johnson', 'Quentin Richardson', 'Shawn Marion', "Amar'e Stoudemire"], tier: 'HARD' },
  { team: 'DET', seasonLabel: '1988–89', year: 1989, note: 'Bad Boys First Title', starters: ['Isiah Thomas', 'Joe Dumars', 'Mark Aguirre', 'Rick Mahorn', 'Bill Laimbeer'], tier: 'HARD' },
  { team: 'HOU', seasonLabel: '1993–94', year: 1994, note: 'Clutch City First Title', starters: ['Kenny Smith', 'Vernon Maxwell', 'Robert Horry', 'Otis Thorpe', 'Hakeem Olajuwon'], tier: 'HARD' },
  { team: 'UTA', seasonLabel: '1996–97', year: 1997, note: 'Back-to-Back Finals Contender', starters: ['John Stockton', 'Jeff Hornacek', 'Bryon Russell', 'Karl Malone', 'Greg Ostertag'], tier: 'HARD' },
  { team: 'SAS', seasonLabel: '2004–05', year: 2005, note: 'Big Three Championship Era', starters: ['Tony Parker', 'Manu Ginobili', 'Bruce Bowen', 'Tim Duncan', 'Nazr Mohammed'], tier: 'HARD' },
  { team: 'NYK', seasonLabel: '2024–25', year: 2025, note: 'Modern Villanova-Core Lineup', starters: ['Jalen Brunson', 'Mikal Bridges', 'Josh Hart', 'OG Anunoby', 'Karl-Anthony Towns'], tier: 'MEDIUM' },
  { team: 'IND', seasonLabel: '2024–25', year: 2025, note: 'Eastern Conference Champions Run', starters: ['Tyrese Haliburton', 'Andrew Nembhard', 'Aaron Nesmith', 'Pascal Siakam', 'Myles Turner'], tier: 'MEDIUM' },
  { team: 'PHI', seasonLabel: '2000–01', year: 2001, note: 'MVP-Led Finals Run', starters: ['Eric Snow', 'Allen Iverson', 'George Lynch', 'Tyrone Hill', 'Dikembe Mutombo'], tier: 'HARD' },
];

export const NBA_FAMOUS_TRADES: readonly NbaTradeEntry[] = [
  { year: 2025, teamA: 'DAL', playerA: 'Luka Doncic', teamB: 'LAL', playerB: 'Anthony Davis', note: 'Blockbuster February 2025 superstar swap', tier: 'EASY' },
  { year: 2024, teamA: 'MIN', playerA: 'Karl-Anthony Towns', teamB: 'NYK', playerB: 'Julius Randle', note: 'Preseason All-Star frontcourt blockbuster', tier: 'EASY' },
  { year: 2025, teamA: 'MIA', playerA: 'Jimmy Butler', teamB: 'GSW', playerB: 'Andrew Wiggins', note: 'Midseason trade deadline wing swap', tier: 'EASY' },
  { year: 2023, teamA: 'POR', playerA: 'Damian Lillard', teamB: 'MIL', playerB: 'Jrue Holiday', note: 'Three-team Eastern–Western guard blockbuster', tier: 'EASY' },
  { year: 2023, teamA: 'BKN', playerA: 'Kevin Durant', teamB: 'PHX', playerB: 'Mikal Bridges', note: 'February deadline deal for a multi-first-round haul', tier: 'EASY' },
  { year: 2023, teamA: 'BKN', playerA: 'Kyrie Irving', teamB: 'DAL', playerB: 'Spencer Dinwiddie', note: 'Midseason backcourt deal sending a guard to Dallas', tier: 'EASY' },
  { year: 2022, teamA: 'UTA', playerA: 'Donovan Mitchell', teamB: 'CLE', playerB: 'Lauri Markkanen', note: 'Summer blockbuster reshaping both rosters', tier: 'EASY' },
  { year: 2022, teamA: 'BKN', playerA: 'James Harden', teamB: 'PHI', playerB: 'Ben Simmons', note: 'High-profile February 2022 guard swap', tier: 'EASY' },
  { year: 2022, teamA: 'IND', playerA: 'Domantas Sabonis', teamB: 'SAC', playerB: 'Tyrese Haliburton', note: 'Franchise-altering All-Star guard-for-big deal', tier: 'EASY' },
  { year: 2019, teamA: 'NOP', playerA: 'Anthony Davis', teamB: 'LAL', playerB: 'Brandon Ingram', note: 'Offseason deal that helped spark the 2020 title', tier: 'EASY' },
  { year: 2019, teamA: 'OKC', playerA: 'Paul George', teamB: 'LAC', playerB: 'Shai Gilgeous-Alexander', note: 'Record draft-pick haul plus a future MVP guard', tier: 'EASY' },
  { year: 2019, teamA: 'OKC', playerA: 'Russell Westbrook', teamB: 'HOU', playerB: 'Chris Paul', note: 'Blockbuster veteran point guard swap', tier: 'EASY' },
  { year: 2018, teamA: 'SAS', playerA: 'Kawhi Leonard', teamB: 'TOR', playerB: 'DeMar DeRozan', note: 'Led directly to Toronto\'s 2019 championship', tier: 'EASY' },
  { year: 2017, teamA: 'CLE', playerA: 'Kyrie Irving', teamB: 'BOS', playerB: 'Isaiah Thomas', note: '2017 Eastern Conference point guard blockbuster', tier: 'EASY' },
  { year: 2014, teamA: 'MIN', playerA: 'Kevin Love', teamB: 'CLE', playerB: 'Andrew Wiggins', note: 'Three-team deal sending a #1 overall pick to Minnesota', tier: 'EASY' },
  { year: 2004, teamA: 'LAL', playerA: "Shaquille O'Neal", teamB: 'MIA', playerB: 'Lamar Odom', note: 'Ended a three-peat dynasty era in Los Angeles', tier: 'EASY' },
  { year: 1996, teamA: 'CHA', playerA: 'Kobe Bryant', teamB: 'LAL', playerB: 'Vlade Divac', note: 'Historic 1996 draft-night trade', tier: 'EASY' },
  { year: 2023, teamA: 'TOR', playerA: 'OG Anunoby', teamB: 'NYK', playerB: 'RJ Barrett', note: 'Late-December 2023 Atlantic Division trade', tier: 'MEDIUM' },
  { year: 2023, teamA: 'WAS', playerA: 'Kristaps Porzingis', teamB: 'BOS', playerB: 'Marcus Smart', note: 'Three-team deal ahead of Boston\'s 18th title', tier: 'MEDIUM' },
  { year: 2023, teamA: 'WAS', playerA: 'Bradley Beal', teamB: 'PHX', playerB: 'Chris Paul', note: 'Summer blockbuster building Phoenix\'s Big Three', tier: 'MEDIUM' },
  { year: 2019, teamA: 'GSW', playerA: 'Kevin Durant', teamB: 'BKN', playerB: "D'Angelo Russell", note: '2019 free-agency sign-and-trade', tier: 'MEDIUM' },
  { year: 2018, teamA: 'LAC', playerA: 'Blake Griffin', teamB: 'DET', playerB: 'Tobias Harris', note: 'Midseason deal breaking up the Lob City core', tier: 'MEDIUM' },
  { year: 2017, teamA: 'CHI', playerA: 'Jimmy Butler', teamB: 'MIN', playerB: 'Zach LaVine', note: '2017 draft-night blockbuster', tier: 'MEDIUM' },
  { year: 2017, teamA: 'SAC', playerA: 'DeMarcus Cousins', teamB: 'NOP', playerB: 'Buddy Hield', note: '2017 All-Star weekend deal', tier: 'MEDIUM' },
  { year: 2012, teamA: 'OKC', playerA: 'James Harden', teamB: 'HOU', playerB: 'Kevin Martin', note: 'Reshaped the Western Conference for a decade', tier: 'MEDIUM' },
  { year: 2011, teamA: 'NOP', playerA: 'Chris Paul', teamB: 'LAC', playerB: 'Eric Gordon', note: 'Launched the Lob City era in Los Angeles', tier: 'MEDIUM' },
  { year: 2011, teamA: 'DEN', playerA: 'Carmelo Anthony', teamB: 'NYK', playerB: 'Danilo Gallinari', note: 'Three-team deadline blockbuster to Madison Square Garden', tier: 'MEDIUM' },
  { year: 2008, teamA: 'MEM', playerA: 'Pau Gasol', teamB: 'LAL', playerB: 'Kwame Brown', note: 'Returned Los Angeles to back-to-back titles', tier: 'MEDIUM' },
  { year: 2007, teamA: 'MIN', playerA: 'Kevin Garnett', teamB: 'BOS', playerB: 'Al Jefferson', note: 'Completed Boston\'s 2008 championship Big Three', tier: 'MEDIUM' },
  { year: 2007, teamA: 'OKC', playerA: 'Ray Allen', teamB: 'BOS', playerB: 'Jeff Green', note: '2007 draft-night trade with Seattle', tier: 'MEDIUM' },
  { year: 2004, teamA: 'ORL', playerA: 'Tracy McGrady', teamB: 'HOU', playerB: 'Steve Francis', note: 'Seven-player offseason swap between East and West', tier: 'MEDIUM' },
  { year: 1998, teamA: 'GSW', playerA: 'Vince Carter', teamB: 'TOR', playerB: 'Antawn Jamison', note: 'Former college teammate draft-night swap', tier: 'MEDIUM' },
  { year: 2022, teamA: 'SAS', playerA: 'Dejounte Murray', teamB: 'ATL', playerB: 'Danilo Gallinari', note: 'Multiple first-round picks moved in summer 2022', tier: 'HARD' },
  { year: 2011, teamA: 'UTA', playerA: 'Deron Williams', teamB: 'BKN', playerB: 'Derrick Favors', note: 'Surprise February 2011 franchise-guard trade', tier: 'HARD' },
  { year: 2006, teamA: 'PHI', playerA: 'Allen Iverson', teamB: 'DEN', playerB: 'Andre Miller', note: 'December 2006 East–West guard blockbuster', tier: 'HARD' },
  { year: 2001, teamA: 'PHX', playerA: 'Jason Kidd', teamB: 'BKN', playerB: 'Stephon Marbury', note: 'Sparked back-to-back Finals appearances for New Jersey', tier: 'HARD' },
  { year: 1995, teamA: 'POR', playerA: 'Clyde Drexler', teamB: 'HOU', playerB: 'Otis Thorpe', note: 'Deadline deal ahead of Houston\'s back-to-back title', tier: 'HARD' },
  { year: 1992, teamA: 'PHI', playerA: 'Charles Barkley', teamB: 'PHX', playerB: 'Jeff Hornacek', note: 'Pre-1993 MVP-season blockbuster deal', tier: 'HARD' },
  { year: 1987, teamA: 'OKC', playerA: 'Scottie Pippen', teamB: 'CHI', playerB: 'Olden Polynice', note: 'Seattle–Chicago draft-night swap', tier: 'HARD' },
];

export const NBA_FRANCHISE_LEADERS: readonly NbaFranchiseLeadersEntry[] = [
  { team: 'ATL', points: { player: 'Dominique Wilkins', value: '23,292' }, rebounds: { player: 'Bob Pettit', value: '12,849' }, assists: { player: 'Trae Young', value: '4,600+' }, games: { player: 'Dominique Wilkins', value: '882' } },
  { team: 'BOS', points: { player: 'John Havlicek', value: '26,395' }, rebounds: { player: 'Bill Russell', value: '21,620' }, assists: { player: 'Bob Cousy', value: '6,945' }, games: { player: 'John Havlicek', value: '1,270' } },
  { team: 'BKN', points: { player: 'Brook Lopez', value: '10,444' }, rebounds: { player: 'Buck Williams', value: '7,576' }, assists: { player: 'Jason Kidd', value: '4,620' }, games: { player: 'Buck Williams', value: '635' } },
  { team: 'CHA', points: { player: 'Kemba Walker', value: '12,009' }, rebounds: { player: 'Emeka Okafor', value: '3,516' }, assists: { player: 'Muggsy Bogues', value: '5,557' }, games: { player: 'Dell Curry', value: '701' } },
  { team: 'CHI', points: { player: 'Michael Jordan', value: '29,277' }, rebounds: { player: 'Michael Jordan', value: '5,836' }, assists: { player: 'Michael Jordan', value: '5,012' }, games: { player: 'Michael Jordan', value: '930' } },
  { team: 'CLE', points: { player: 'LeBron James', value: '23,119' }, rebounds: { player: 'LeBron James', value: '6,190' }, assists: { player: 'LeBron James', value: '6,228' }, games: { player: 'LeBron James', value: '849' } },
  { team: 'DAL', points: { player: 'Dirk Nowitzki', value: '31,560' }, rebounds: { player: 'Dirk Nowitzki', value: '11,489' }, assists: { player: 'Derek Harper', value: '5,111' }, games: { player: 'Dirk Nowitzki', value: '1,522' } },
  { team: 'DEN', points: { player: 'Alex English', value: '21,645' }, rebounds: { player: 'Nikola Jokic', value: '8,200+' }, assists: { player: 'Nikola Jokic', value: '5,400+' }, games: { player: 'Alex English', value: '837' } },
  { team: 'DET', points: { player: 'Isiah Thomas', value: '18,822' }, rebounds: { player: 'Bill Laimbeer', value: '9,430' }, assists: { player: 'Isiah Thomas', value: '9,061' }, games: { player: 'Joe Dumars', value: '1,018' } },
  { team: 'GSW', points: { player: 'Stephen Curry', value: '25,300+' }, rebounds: { player: 'Nate Thurmond', value: '12,771' }, assists: { player: 'Stephen Curry', value: '6,500+' }, games: { player: 'Stephen Curry', value: '1,026+' } },
  { team: 'HOU', points: { player: 'Hakeem Olajuwon', value: '26,511' }, rebounds: { player: 'Hakeem Olajuwon', value: '13,382' }, assists: { player: 'James Harden', value: '4,796' }, games: { player: 'Hakeem Olajuwon', value: '1,177' } },
  { team: 'IND', points: { player: 'Reggie Miller', value: '25,279' }, rebounds: { player: 'Mel Daniels', value: '7,643 (incl. ABA)' }, assists: { player: 'Reggie Miller', value: '4,141' }, games: { player: 'Reggie Miller', value: '1,389' } },
  { team: 'LAC', points: { player: 'Randy Smith', value: '12,735' }, rebounds: { player: 'DeAndre Jordan', value: '7,988' }, assists: { player: 'Chris Paul', value: '4,023' }, games: { player: 'DeAndre Jordan', value: '750' } },
  { team: 'LAL', points: { player: 'Kobe Bryant', value: '33,643' }, rebounds: { player: 'Elgin Baylor', value: '11,463' }, assists: { player: 'Magic Johnson', value: '10,141' }, games: { player: 'Kobe Bryant', value: '1,346' } },
  { team: 'MEM', points: { player: 'Mike Conley', value: '11,733' }, rebounds: { player: 'Marc Gasol', value: '5,942' }, assists: { player: 'Mike Conley', value: '4,509' }, games: { player: 'Mike Conley', value: '788' } },
  { team: 'MIA', points: { player: 'Dwyane Wade', value: '21,556' }, rebounds: { player: 'Udonis Haslem', value: '5,791' }, assists: { player: 'Dwyane Wade', value: '5,310' }, games: { player: 'Dwyane Wade', value: '948' } },
  { team: 'MIL', points: { player: 'Giannis Antetokounmpo', value: '20,500+' }, rebounds: { player: 'Giannis Antetokounmpo', value: '8,500+' }, assists: { player: 'Giannis Antetokounmpo', value: '4,200+' }, games: { player: 'Giannis Antetokounmpo', value: '860+' } },
  { team: 'MIN', points: { player: 'Kevin Garnett', value: '19,201' }, rebounds: { player: 'Kevin Garnett', value: '10,718' }, assists: { player: 'Kevin Garnett', value: '4,216' }, games: { player: 'Kevin Garnett', value: '970' } },
  { team: 'NOP', points: { player: 'Anthony Davis', value: '11,059' }, rebounds: { player: 'Anthony Davis', value: '4,906' }, assists: { player: 'Chris Paul', value: '4,228' }, games: { player: 'David West', value: '530' } },
  { team: 'NYK', points: { player: 'Patrick Ewing', value: '23,665' }, rebounds: { player: 'Patrick Ewing', value: '10,759' }, assists: { player: 'Walt Frazier', value: '4,791' }, games: { player: 'Patrick Ewing', value: '1,039' } },
  { team: 'OKC', points: { player: 'Russell Westbrook', value: '18,859' }, rebounds: { player: 'Jack Sikma', value: '7,729' }, assists: { player: 'Gary Payton', value: '7,384' }, games: { player: 'Gary Payton', value: '999' } },
  { team: 'ORL', points: { player: 'Dwight Howard', value: '11,435' }, rebounds: { player: 'Dwight Howard', value: '8,072' }, assists: { player: 'Jameer Nelson', value: '3,501' }, games: { player: 'Nick Anderson', value: '692' } },
  { team: 'PHI', points: { player: 'Hal Greer', value: '21,586' }, rebounds: { player: 'Dolph Schayes', value: '11,256' }, assists: { player: 'Maurice Cheeks', value: '6,212' }, games: { player: 'Hal Greer', value: '1,122' } },
  { team: 'PHX', points: { player: 'Devin Booker', value: '16,500+' }, rebounds: { player: 'Alvan Adams', value: '6,937' }, assists: { player: 'Steve Nash', value: '6,997' }, games: { player: 'Alvan Adams', value: '988' } },
  { team: 'POR', points: { player: 'Damian Lillard', value: '19,376+' }, rebounds: { player: 'LaMarcus Aldridge', value: '5,434' }, assists: { player: 'Terry Porter', value: '5,319' }, games: { player: 'Clyde Drexler', value: '867' } },
  { team: 'SAC', points: { player: 'Oscar Robertson', value: '22,009' }, rebounds: { player: 'Sam Lacey', value: '9,353' }, assists: { player: 'Oscar Robertson', value: '7,731' }, games: { player: 'Sam Lacey', value: '888' } },
  { team: 'SAS', points: { player: 'Tim Duncan', value: '26,496' }, rebounds: { player: 'Tim Duncan', value: '15,091' }, assists: { player: 'Tony Parker', value: '6,829' }, games: { player: 'Tim Duncan', value: '1,392' } },
  { team: 'TOR', points: { player: 'DeMar DeRozan', value: '13,296' }, rebounds: { player: 'Chris Bosh', value: '4,776' }, assists: { player: 'Kyle Lowry', value: '4,277' }, games: { player: 'DeMar DeRozan', value: '675' } },
  { team: 'UTA', points: { player: 'Karl Malone', value: '36,374' }, rebounds: { player: 'Karl Malone', value: '14,601' }, assists: { player: 'John Stockton', value: '15,806' }, games: { player: 'John Stockton', value: '1,504' } },
  { team: 'WAS', points: { player: 'Elvin Hayes', value: '15,551' }, rebounds: { player: 'Wes Unseld', value: '13,769' }, assists: { player: 'John Wall', value: '5,282' }, games: { player: 'Wes Unseld', value: '984' } },
];
