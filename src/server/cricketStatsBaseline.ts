import { CRICKET_CATALOG_PLAYERS, type CricketCatalogPlayer, type CricketRole } from '../data/cricketConfig.ts';
import type {
  CricketFormat,
  CricketFormatStats,
  CricketLegendMetrics,
  CricketPlayerStatsInput,
} from '../types/cricketRanking.ts';

/**
 * Server-only baseline cricket statistics profiles used whenever the live synced
 * Cricsheet format database (`.data/cricket_players_db.json`) is not present.
 * Explicitly tagged `dataSource: 'baseline-profile'` so API consumers always know
 * whether rankings came from synced ball-by-ball match logs or catalog baselines.
 */

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function unitNoise(seed: string): number {
  return (hashSeed(seed) % 10_000) / 10_000;
}

function range(seed: string, min: number, max: number): number {
  return min + (max - min) * unitNoise(seed);
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Normalized skill scalar (0–1) anchored to the catalog player's current baseline tier. */
function tierSkillBand(player: CricketCatalogPlayer): [number, number] {
  if (player.tier === 'ELITE') return [0.84, 0.99];
  if (player.tier === 'GOLD') return [0.64, 0.83];
  if (player.tier === 'SILVER') return [0.34, 0.63];
  return [0.08, 0.33];
}

function buildFormatStats(
  player: CricketCatalogPlayer,
  format: CricketFormat,
  skillBase: number
): CricketFormatStats {
  const key = `${player.id}|${format}`;
  const fmtVariance = (unitNoise(`${key}|var`) - 0.5) * 0.14;
  const skill = Math.max(0.03, Math.min(0.99, skillBase + fmtVariance));
  const role: CricketRole = player.role;

  // Format-realistic sample sizes (rookies/Bronze occasionally below minimum threshold)
  const matchesRange: Record<CricketFormat, [number, number]> = {
    TEST: [8, 95],
    ODI: [12, 165],
    T20I: [10, 120],
    IPL: [10, 175],
  };
  const [mMin, mMax] = matchesRange[format];
  const matches = Math.round(mMin + (mMax - mMin) * (0.25 + 0.70 * skill) * (0.75 + 0.5 * unitNoise(`${key}|m`)));
  const inningsFactor =
    format === 'TEST'
      ? role === 'BOWL'
        ? 1.15
        : 1.72
      : role === 'BOWL'
        ? 0.42
        : role === 'ALL'
          ? 0.82
          : 0.95;
  const innings = Math.max(1, Math.round(matches * inningsFactor));
  const yearsActive = Math.max(1, Math.min(18, Math.round(matches / (format === 'TEST' ? 7 : format === 'IPL' ? 12 : 11)) + 1));

  // Role- and format-realistic batting numbers
  let battingAvg = 0;
  let strikeRate = 0;
  let runsPerInnings = 0;
  let notOuts = 0;
  let runs = 0;
  let ballsFaced = 0;
  let fifties = 0;
  let hundreds = 0;

  if (role === 'BAT') {
    if (format === 'TEST') {
      battingAvg = round2(24 + skill * 31);
      strikeRate = round2(44 + skill * 28);
      runsPerInnings = round2(21 + skill * 28);
    } else if (format === 'ODI') {
      battingAvg = round2(26 + skill * 30);
      strikeRate = round2(74 + skill * 34);
      runsPerInnings = round2(22 + skill * 27);
    } else {
      battingAvg = round2(18 + skill * 26);
      strikeRate = round2(114 + skill * 48);
      runsPerInnings = round2(16 + skill * 24);
    }
    notOuts = Math.round(innings * range(`${key}|no`, 0.08, 0.20));
  } else if (role === 'WK') {
    if (format === 'TEST') {
      battingAvg = round2(20 + skill * 25);
      strikeRate = round2(45 + skill * 32);
      runsPerInnings = round2(18 + skill * 22);
    } else if (format === 'ODI') {
      battingAvg = round2(22 + skill * 25);
      strikeRate = round2(76 + skill * 34);
      runsPerInnings = round2(19 + skill * 22);
    } else {
      battingAvg = round2(16 + skill * 24);
      strikeRate = round2(116 + skill * 46);
      runsPerInnings = round2(15 + skill * 22);
    }
    notOuts = Math.round(innings * range(`${key}|no`, 0.12, 0.25));
  } else if (role === 'ALL') {
    if (format === 'TEST') {
      battingAvg = round2(18 + skill * 26);
      strikeRate = round2(48 + skill * 28);
      runsPerInnings = round2(16 + skill * 22);
    } else if (format === 'ODI') {
      battingAvg = round2(18 + skill * 24);
      strikeRate = round2(78 + skill * 38);
      runsPerInnings = round2(15 + skill * 20);
    } else {
      battingAvg = round2(14 + skill * 22);
      strikeRate = round2(118 + skill * 46);
      runsPerInnings = round2(12 + skill * 19);
    }
    notOuts = Math.round(innings * range(`${key}|no`, 0.16, 0.30));
  } else {
    if (format === 'TEST') {
      battingAvg = round2(6 + skill * 14);
      strikeRate = round2(36 + skill * 26);
      runsPerInnings = round2(5 + skill * 12);
    } else if (format === 'ODI') {
      battingAvg = round2(7 + skill * 13);
      strikeRate = round2(62 + skill * 38);
      runsPerInnings = round2(5 + skill * 10);
    } else {
      battingAvg = round2(6 + skill * 11);
      strikeRate = round2(82 + skill * 52);
      runsPerInnings = round2(4 + skill * 9);
    }
    notOuts = Math.round(innings * range(`${key}|no`, 0.25, 0.45));
  }

  runs = Math.max(0, Math.round(runsPerInnings * innings));
  ballsFaced = Math.max(1, Math.round((runs * 100) / Math.max(25, strikeRate)));
  fifties = role === 'BOWL' ? Math.round(innings * 0.01) : Math.round((innings * (0.08 + skill * 0.24)));
  hundreds =
    format === 'TEST' && (role === 'BAT' || role === 'WK')
      ? Math.round(innings * (0.02 + skill * 0.16))
      : format === 'ODI' && role === 'BAT'
        ? Math.round(innings * (0.01 + skill * 0.12))
        : Math.round(innings * Math.max(0, skill - 0.65) * 0.08);

  // Role- and format-realistic bowling numbers (lower avg, econ & SR are better!)
  let oversBowled = 0;
  let bowlingAvg = 0;
  let economy = 0;
  let bowlingStrikeRate = 0;
  let wicketsPerMatch = 0;
  let wickets = 0;
  let runsConceded = 0;

  if (role === 'BOWL') {
    oversBowled =
      format === 'TEST'
        ? Math.round(matches * range(`${key}|ov`, 22, 36))
        : format === 'ODI'
          ? Math.round(matches * range(`${key}|ov`, 7.2, 9.6))
          : Math.round(matches * range(`${key}|ov`, 3.1, 3.9));
    if (format === 'TEST') {
      bowlingAvg = round2(39 - skill * 18);
      economy = round2(3.65 - skill * 1.15);
      bowlingStrikeRate = round2(69 - skill * 26);
      wicketsPerMatch = round2(1.9 + skill * 2.5);
    } else if (format === 'ODI') {
      bowlingAvg = round2(41 - skill * 18);
      economy = round2(6.35 - skill * 1.75);
      bowlingStrikeRate = round2(46 - skill * 18);
      wicketsPerMatch = round2(0.85 + skill * 1.15);
    } else {
      bowlingAvg = round2(34 - skill * 16);
      economy = round2(9.85 - skill * 3.15);
      bowlingStrikeRate = round2(24 - skill * 9.5);
      wicketsPerMatch = round2(0.70 + skill * 0.98);
    }
    wickets = Math.max(1, Math.round(wicketsPerMatch * matches));
    runsConceded = Math.max(1, Math.round(wickets * bowlingAvg));
  } else if (role === 'ALL') {
    oversBowled =
      format === 'TEST'
        ? Math.round(matches * range(`${key}|ov`, 10, 22))
        : format === 'ODI'
          ? Math.round(matches * range(`${key}|ov`, 4.2, 7.6))
          : Math.round(matches * range(`${key}|ov`, 1.8, 3.4));
    if (format === 'TEST') {
      bowlingAvg = round2(45 - skill * 19);
      economy = round2(3.95 - skill * 1.15);
      bowlingStrikeRate = round2(76 - skill * 26);
      wicketsPerMatch = round2(0.95 + skill * 1.75);
    } else if (format === 'ODI') {
      bowlingAvg = round2(46 - skill * 19);
      economy = round2(6.65 - skill * 1.75);
      bowlingStrikeRate = round2(51 - skill * 19);
      wicketsPerMatch = round2(0.55 + skill * 0.95);
    } else {
      bowlingAvg = round2(38 - skill * 17);
      economy = round2(10.25 - skill * 3.10);
      bowlingStrikeRate = round2(27 - skill * 10);
      wicketsPerMatch = round2(0.42 + skill * 0.85);
    }
    wickets = Math.max(1, Math.round(wicketsPerMatch * matches));
    runsConceded = Math.max(1, Math.round(wickets * bowlingAvg));
  } else {
    // Non-bowling roles get neutral placeholder bowling numbers outside their role cohort
    oversBowled = 0;
    bowlingAvg = 99;
    economy = format === 'TEST' ? 5.5 : format === 'ODI' ? 8.5 : 12.0;
    bowlingStrikeRate = 120;
    wicketsPerMatch = 0;
    wickets = 0;
    runsConceded = 0;
  }

  const legalBallsBowled = Math.round(oversBowled * 6);
  const fourWickets = role === 'BOWL' || role === 'ALL' ? Math.round(wickets * (0.02 + skill * 0.05)) : 0;
  const fiveWickets =
    format === 'TEST' && (role === 'BOWL' || role === 'ALL') ? Math.round(wickets * (0.015 + skill * 0.04)) : 0;

  // Fielding & wicketkeeping stats
  const catches =
    role === 'WK'
      ? Math.round(matches * range(`${key}|ct`, format === 'TEST' ? 2.4 : 0.75, format === 'TEST' ? 3.8 : 1.35) * (0.7 + 0.5 * skill))
      : Math.round(matches * range(`${key}|ct`, 0.25, 0.75) * (0.65 + 0.6 * skill));
  const stumpings =
    role === 'WK'
      ? Math.round(matches * range(`${key}|st`, format === 'TEST' ? 0.08 : 0.14, format === 'TEST' ? 0.35 : 0.38) * (0.65 + 0.6 * skill))
      : 0;
  const runOuts = Math.round(matches * range(`${key}|ro`, 0.03, 0.14));
  const dismissalsPerInnings =
    role === 'WK'
      ? round2((catches + stumpings) / Math.max(1, format === 'TEST' ? matches * 1.85 : matches))
      : round2((catches + runOuts) / Math.max(1, matches));

  const consistencyScore = round1(Math.max(15, Math.min(99, 28 + skill * 62 + (unitNoise(`${key}|con`) - 0.5) * 14)));
  const recentFormScore = round1(Math.max(15, Math.min(99, 24 + skill * 64 + (unitNoise(`${key}|rf`) - 0.5) * 20)));
  const fieldingScore = round1(Math.max(20, Math.min(98, 32 + skill * 56 + (unitNoise(`${key}|fld`) - 0.5) * 14)));
  const wkEfficiencyScore =
    role === 'WK'
      ? round1(Math.max(25, Math.min(99, 36 + skill * 54 + (unitNoise(`${key}|wke`) - 0.5) * 12)))
      : 0;

  return {
    format,
    matches,
    innings,
    runs,
    ballsFaced,
    notOuts,
    battingAvg,
    strikeRate,
    runsPerInnings,
    consistencyScore,
    fifties,
    hundreds,
    oversBowled,
    legalBallsBowled,
    wickets,
    runsConceded,
    bowlingAvg,
    economy,
    bowlingStrikeRate,
    wicketsPerMatch,
    fourWickets,
    fiveWickets,
    catches,
    stumpings,
    runOuts,
    dismissalsPerInnings,
    fieldingScore,
    wkEfficiencyScore,
    recentFormScore,
    yearsActive,
  };
}

/** Curated historical elevation bonuses for all-time icons so Legend scores reflect true stature. */
const ALL_TIME_ICON_NAMES = new Set([
  'don bradman',
  'sachin tendulkar',
  'garfield sobers',
  'muttiah muralitharan',
  'shane warne',
  'viv richards',
  'brian lara',
  'jacques kallis',
  'wasim akram',
  'glenn mcgrath',
  'imran khan',
  'malcolm marshall',
  'ms dhoni',
  'adam gilchrist',
  'kumar sangakkara',
  'ricky ponting',
  'ab de villiers',
  'dale steyn',
  'lasith malinga',
  'sunil gavaskar',
  'kapil dev',
]);

function buildLegendMetrics(player: CricketCatalogPlayer): CricketLegendMetrics {
  const lower = player.name.toLowerCase();
  const isAllTime = ALL_TIME_ICON_NAMES.has(lower);
  const base = isAllTime ? 90 : player.league === 'IPL' ? 76 : 80;
  const seed = player.id;
  return {
    careerPerformance: round1(Math.min(99, base + range(`${seed}|car`, -3, 8))),
    peakPerformance: round1(Math.min(99, base + range(`${seed}|peak`, -2, 9))),
    longevity: round1(Math.min(99, base + range(`${seed}|lon`, -5, 7))),
    majorTournamentPerformance: round1(Math.min(99, base + range(`${seed}|mt`, -4, 8))),
    historicalAchievements: round1(Math.min(99, base + range(`${seed}|ach`, -4, 9))),
  };
}

export function buildBaselineCricketStatsInputs(): CricketPlayerStatsInput[] {
  return CRICKET_CATALOG_PLAYERS.map((player) => {
    if (player.tier === 'LEGEND') {
      return {
        id: player.id,
        name: player.name,
        country: player.country,
        league: player.league,
        iplTeam: player.iplTeam,
        role: player.role,
        retired: true,
        dataSource: 'baseline-profile',
        formatStats: {},
        legendMetrics: buildLegendMetrics(player),
      };
    }

    const [lo, hi] = tierSkillBand(player);
    const skillBase = lo + (hi - lo) * unitNoise(`${player.id}|skill`);

    const formatStats: Partial<Record<CricketFormat, CricketFormatStats>> = {};
    if (player.league === 'IPL') {
      formatStats.IPL = buildFormatStats(player, 'IPL', skillBase);
    } else {
      formatStats.TEST = buildFormatStats(player, 'TEST', skillBase);
      formatStats.ODI = buildFormatStats(player, 'ODI', skillBase);
      formatStats.T20I = buildFormatStats(player, 'T20I', skillBase);
    }

    return {
      id: player.id,
      name: player.name,
      country: player.country,
      league: player.league,
      iplTeam: player.iplTeam,
      role: player.role,
      retired: false,
      dataSource: 'baseline-profile',
      formatStats,
    };
  });
}
