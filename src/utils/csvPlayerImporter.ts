import type { LeagueName, PlayerCard, RawFc27Record } from '../data/gddData';

export interface ParsedCsvImportResult {
  mode: 'REPLACE' | 'MERGE';
  fileName: string;
  totalCsvRows: number;
  matchedLeaguePlayers: RawFc27Record[];
  matchedClassicLegends: Partial<Record<LeagueName, PlayerCard[]>>;
  legendAddedCount: number;
  leagueBreakdown: Record<string, number>;
}

const EA_LEAGUE_ID_MAP: Record<string, string> = {
  '13': 'Premier League',
  '53': 'La Liga',
  '16': 'Ligue 1',
  '19': 'Bundesliga',
  '31': 'Serie A Enilive',
};

const LEAGUE_NAME_ALIAS_MAP: Record<string, string> = {
  'premier league': 'Premier League',
  'la liga': 'La Liga',
  'laliga ea sports': 'La Liga',
  'ligue 1': 'Ligue 1',
  'ligue 1 mcdonald\'s': 'Ligue 1',
  bundesliga: 'Bundesliga',
  'serie a': 'Serie A Enilive',
  'serie a enilive': 'Serie A Enilive',
};

const CLUB_NORMALIZATION: Record<string, string> = {
  'Paris Saint-Germain': 'Paris SG',
  'Bayern München': 'FC Bayern München',
  'FC Bayern Munich': 'FC Bayern München',
  'Manchester United': 'Man Utd',
  'Tottenham Hotspur': 'Spurs',
  'Newcastle United': 'Newcastle Utd',
  'Nottingham Forest': "Nott'm Forest",
  'Bayer 04 Leverkusen': 'Leverkusen',
  'Olympique de Marseille': 'OM',
  'Olympique Lyonnais': 'OL',
  'Inter': 'Lombardia FC',
  'Inter Milan': 'Lombardia FC',
  'AC Milan': 'Milano FC',
  'Milan': 'Milano FC',
};

const UCL_CLUBS_SET = new Set<string>([
  'Real Madrid',
  'FC Barcelona',
  'Atlético de Madrid',
  'Athletic Club',
  'Villarreal CF',
  'Manchester City',
  'Arsenal',
  'Liverpool',
  'Chelsea',
  'Newcastle Utd',
  'Spurs',
  'Man Utd',
  'Paris SG',
  'AS Monaco',
  'OM',
  'LOSC Lille',
  'FC Bayern München',
  'Leverkusen',
  'Borussia Dortmund',
  'Frankfurt',
  'VfB Stuttgart',
  'RB Leipzig',
  'Lombardia FC',
  'Milano FC',
  'Juventus',
  'SSC Napoli',
  'Bergamo Calcio',
  'AS Roma',
  'Ajax',
  'PSV',
  'Feyenoord',
  'SL Benfica',
  'Sporting CP',
]);

// Map Rest of World / Classic XI club names to their home League + Club
function detectClassicXiTeam(
  clubRaw: string,
  leagueIdRaw: string
): { league: LeagueName; club: string } | null {
  const c = clubRaw.trim().toLowerCase();
  const isRestOfWorldOrIcon =
    leagueIdRaw === '76' ||
    leagueIdRaw === '2118' ||
    c.includes('classic') ||
    c.includes('icon') ||
    c.includes('legend') ||
    c.includes('soccer aid') ||
    c.includes('world xi');

  if (!isRestOfWorldOrIcon) return null;

  if (c.includes('chelsea')) return { league: 'Premier League', club: 'Chelsea' };
  if (c.includes('liverpool')) return { league: 'Premier League', club: 'Liverpool' };
  if (c.includes('arsenal')) return { league: 'Premier League', club: 'Arsenal' };
  if (c.includes('man utd') || c.includes('manchester united') || c.includes('man united')) {
    return { league: 'Premier League', club: 'Man Utd' };
  }
  if (c.includes('man city') || c.includes('manchester city')) {
    return { league: 'Premier League', club: 'Manchester City' };
  }
  if (c.includes('tottenham') || c.includes('spurs')) {
    return { league: 'Premier League', club: 'Spurs' };
  }
  if (c.includes('premier league') || c.includes('pl xi') || c.includes('pl classic')) {
    return { league: 'Premier League', club: 'Premier League XI' };
  }
  if (c.includes('real madrid')) return { league: 'La Liga', club: 'Real Madrid' };
  if (c.includes('barcelona')) return { league: 'La Liga', club: 'FC Barcelona' };
  if (c.includes('bayern')) return { league: 'Bundesliga', club: 'FC Bayern München' };
  if (c.includes('juventus')) return { league: 'Serie A', club: 'Juventus' };
  if (c.includes('inter') || c.includes('lombardia')) return { league: 'Serie A', club: 'Lombardia FC' };
  if (c.includes('milan')) return { league: 'Serie A', club: 'Milano FC' };
  if (c.includes('paris') || c.includes('psg')) return { league: 'Ligue 1', club: 'Paris SG' };
  if (c.includes('soccer aid') || c.includes('world xi') || c.includes('icon') || c.includes('classic')) {
    return { league: 'Champions League', club: clubRaw.trim() || 'Classic XI' };
  }
  return null;
}

function parseCsvRows(str: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inQuotes) {
      if (ch === '"') {
        if (str[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && str[i + 1] === '\n') i++;
      row.push(field);
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.length > 1 || row[0] !== '') rows.push(row);
  }
  return rows;
}

function mapPositionToDeck(posRaw: string): 'GK' | 'DEF' | 'MID' | 'ATK' {
  const p = posRaw.toUpperCase();
  if (p === 'GK') return 'GK';
  if (p === 'CB' || p === 'LB' || p === 'RB' || p === 'LWB' || p === 'RWB') return 'DEF';
  if (p === 'ST' || p === 'CF' || p === 'LW' || p === 'RW') return 'ATK';
  return 'MID';
}

export function parsePlayerCsvText(csvText: string, fileName: string): ParsedCsvImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error('CSV file appears to be empty or missing player rows.');
  }

  const header = rows[0].map((h) => h.trim().replace(/^\uFEFF/, ''));
  const col = new Map<string, number>();
  header.forEach((h, i) => col.set(h, i));

  const getVal = (row: string[], ...keys: string[]): string => {
    for (const k of keys) {
      const idx = col.get(k);
      if (idx !== undefined && row[idx] !== undefined && row[idx] !== '') {
        return row[idx].trim();
      }
    }
    return '';
  };

  const hasIdCol =
    col.has('info.playerid') || col.has('player_id') || col.has('base_id') || col.has('id');
  const hasOvrCol =
    col.has('info.overallrating') || col.has('overall') || col.has('ovr') || col.has('rating');
  if (!hasIdCol || !hasOvrCol) {
    throw new Error(
      'Unrecognized CSV columns. Expected EA FC / CM Tracker format with base_id/info.playerid and rating/info.overallrating.'
    );
  }

  const matchedLeaguePlayers: RawFc27Record[] = [];
  const activePlayerIds = new Set<number>();
  const activePlayerNames = new Set<string>();
  const pendingClassicRows: Array<{
    id: number;
    name: string;
    nat: string;
    ovr: number;
    pos: string;
    ft: 'Left' | 'Right';
    sm: number;
    wf: number;
    stats: [number, number, number, number, number, number];
    ps: string[];
    classicTarget: { league: LeagueName; club: string };
  }> = [];
  const leagueBreakdown: Record<string, number> = {};

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const gender = getVal(r, 'info.gender', 'gender');
    if (gender && gender.toLowerCase() === 'female') continue;

    const id = Number(getVal(r, 'base_id', 'info.playerid', 'player_id', 'id'));
    if (!Number.isFinite(id) || id <= 0) continue;

    const ovr = Number(getVal(r, 'rating', 'info.overallrating', 'overall', 'ovr')) || 70;
    const knownAs = getVal(r, 'common_name', 'info.name.knownas', 'short_name', 'name');
    const firstLast = `${getVal(r, 'first_name', 'info.name.firstname')} ${getVal(
      r,
      'last_name',
      'info.name.lastname'
    )}`.trim();
    const rawFull = getVal(r, 'full_name');
    const flippedFull = rawFull.includes(',')
      ? rawFull
          .split(',')
          .map((s) => s.trim())
          .reverse()
          .join(' ')
      : rawFull;
    const fullName = knownAs || firstLast || flippedFull || `Player #${id}`;
    const pos = (getVal(r, 'primary_position', 'position', 'pos') || 'CM')
      .split(/[|,/\s]/)[0]
      .toUpperCase();
    const rawClub = getVal(r, 'info.teams.club_team.name', 'club_name', 'club');
    const club = CLUB_NORMALIZATION[rawClub] ?? rawClub;
    const rawLeagueId = getVal(r, 'info.league', 'info.teams.club_team.leagueid', 'league_id');
    const rawLeagueName = getVal(r, 'league_name', 'league');
    const nat = getVal(r, 'nation_name', 'info.nation.name', 'nationality_name', 'nationality') || 'Unknown';
    const ft: 'Left' | 'Right' =
      getVal(r, 'foot', 'info.preferredfoot', 'preferred_foot').toLowerCase() === 'left'
        ? 'Left'
        : 'Right';
    const sm = Math.min(5, Math.max(1, Number(getVal(r, 'skill_moves', 'info.skillmoves')) || 3));
    const wf = Math.min(5, Math.max(1, Number(getVal(r, 'weak_foot', 'info.weafoot')) || 3));

    const stats: [number, number, number, number, number, number] =
      pos === 'GK'
        ? [
            Number(getVal(r, 'gk_diving', 'attributes.gkdiving', 'goalkeeping_diving')) || ovr,
            Number(getVal(r, 'gk_handling', 'attributes.gkhandling', 'goalkeeping_handling')) || ovr,
            Number(getVal(r, 'gk_kicking', 'attributes.gkkicking', 'goalkeeping_kicking')) || ovr - 4,
            Number(getVal(r, 'gk_reflexes', 'attributes.gkreflexes', 'goalkeeping_reflexes')) || ovr,
            Number(getVal(r, 'sprint_speed', 'attributes.sprintspeed', 'movement_sprint_speed')) || 50,
            Number(getVal(r, 'gk_positioning', 'attributes.gkpositioning', 'goalkeeping_positioning')) || ovr,
          ]
        : [
            Number(getVal(r, 'pac', 'card_attrs.pac', 'pace')) || 70,
            Number(getVal(r, 'sho', 'card_attrs.sho', 'shooting')) || 65,
            Number(getVal(r, 'pas', 'card_attrs.pas', 'passing')) || 70,
            Number(getVal(r, 'dri', 'card_attrs.dri', 'dribbling')) || 70,
            Number(getVal(r, 'def', 'card_attrs.def', 'defending')) || 60,
            Number(getVal(r, 'phy', 'card_attrs.phy', 'physic')) || 70,
          ];

    const traitsJoined = [
      getVal(r, 'info.traits.trait1', 'player_traits'),
      getVal(r, 'info.traits.trait2'),
    ]
      .filter(Boolean)
      .join(', ');
    const ps = traitsJoined
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('Career '));

    const mappedLeague =
      EA_LEAGUE_ID_MAP[rawLeagueId] ??
      LEAGUE_NAME_ALIAS_MAP[rawLeagueName.toLowerCase()];

    if (mappedLeague) {
      activePlayerIds.add(id);
      activePlayerNames.add(fullName.toLowerCase());
      leagueBreakdown[mappedLeague] = (leagueBreakdown[mappedLeague] ?? 0) + 1;
      matchedLeaguePlayers.push({
        id,
        n: fullName,
        o: ovr,
        pos,
        c: club,
        l: mappedLeague,
        nat,
        ft,
        sm,
        wf,
        stats,
        ...(UCL_CLUBS_SET.has(club) ? { ucl: 1 } : {}),
        ...(ps.length > 0 ? { ps } : {}),
      });
      continue;
    }

    const classicTarget = detectClassicXiTeam(rawClub, rawLeagueId);
    if (classicTarget) {
      pendingClassicRows.push({
        id,
        name: fullName,
        nat,
        ovr,
        pos,
        ft,
        sm,
        wf,
        stats,
        ps,
        classicTarget,
      });
    }
  }

  // Only include Classic XI / Rest of World players as Legends if they do NOT play active soccer currently!
  const matchedClassicLegends: Partial<Record<LeagueName, PlayerCard[]>> = {};
  let legendAddedCount = 0;

  for (const item of pendingClassicRows) {
    if (activePlayerIds.has(item.id) || activePlayerNames.has(item.name.toLowerCase())) {
      continue;
    }
    const deckPos = mapPositionToDeck(item.pos);
    const legCard: PlayerCard = {
      variantId: `csv-leg-${item.classicTarget.league.toLowerCase().replace(/\s+/g, '-')}-${item.id}`,
      athleteId: `csv-leg-${item.id}`,
      eaPlayerId: item.id,
      name: item.name,
      nationality: item.nat,
      league: item.classicTarget.league,
      domesticLeague: item.classicTarget.league,
      club: item.classicTarget.club,
      position: deckPos,
      fc27Position: item.pos,
      fifaRating: Math.max(90, item.ovr),
      tier: 'LEGEND',
      points: 10,
      preferredFoot: item.ft,
      skillMoves: item.sm,
      weakFoot: item.wf,
      playstyles: item.ps,
      stats: item.stats,
      isChampionsLeague: true,
      isLeagueWinnerClub: true,
      era: 'Classic XI Legend',
      statTag: item.ps[0] ?? 'Classic XI Legend',
    };
    const bucket = matchedClassicLegends[item.classicTarget.league] ?? [];
    bucket.push(legCard);
    matchedClassicLegends[item.classicTarget.league] = bucket;
    legendAddedCount++;
  }

  if (matchedLeaguePlayers.length === 0 && legendAddedCount === 0) {
    throw new Error(
      'No players from the 7 supported leagues or Classic XI teams were found in this CSV.'
    );
  }

  matchedLeaguePlayers.sort((a, b) => b.o - a.o || a.id - b.id);

  return {
    mode: matchedLeaguePlayers.length >= 500 ? 'REPLACE' : 'MERGE',
    fileName,
    totalCsvRows: rows.length - 1,
    matchedLeaguePlayers,
    matchedClassicLegends,
    legendAddedCount,
    leagueBreakdown,
  };
}
