import type { CricketLeagueId, CricketRole } from '../data/cricketConfig.ts';
import type { TriviaAnswerKind, TriviaDifficulty } from '../config/triviaConfig.ts';
import {
  CHAMPIONS_TROPHIES,
  INTL_COUNTRY_ALIASES,
  INTL_TRIVIA_PLAYERS,
  IPL_FRANCHISES,
  IPL_SEASONS,
  IPL_TEAM_ALIASES,
  IPL_TRIVIA_PLAYERS,
  ODI_WORLD_CUPS,
  T20_WORLD_CUPS,
  WTC_FINALS,
  type IntlTriviaPlayer,
  type IplTriviaPlayer,
} from './cricketTriviaData.ts';

/**
 * Server-only Cricket Trivia Question Bank (separate International & IPL banks).
 * Never imported by frontend code so answers, hints, and pools stay private on the server.
 *
 * Target size: 25,000 International + 25,000 IPL = 50,000 unique free-text questions.
 * Every question has ONE unambiguous PLAYER or TEAM answer (no multiple-choice options).
 */
export interface CricketTriviaQuestion {
  id: string;
  league: CricketLeagueId;
  category: string;
  difficulty: TriviaDifficulty;
  answerKind: TriviaAnswerKind;
  prompt: string;
  correctAnswer: string;
  acceptedAliases: string[];
  hint: string;
  explanation: string;
  curated?: boolean;
}

export interface CricketTriviaBankStats {
  total: number;
  byLeague: Record<CricketLeagueId, number>;
  byDifficulty: Record<CricketLeagueId, Record<TriviaDifficulty, number>>;
  curatedByLeague: Record<CricketLeagueId, number>;
  categoriesByLeague: Record<CricketLeagueId, Record<string, number>>;
}

const TARGET_PER_LEAGUE = 25_000;

const ROLE_LABELS: Record<CricketRole, string> = {
  WK: 'wicketkeeper-batter',
  BAT: 'specialist batter',
  ALL: 'all-rounder',
  BOWL: 'frontline bowler',
};

export function normalizeCricketTriviaText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const out = items.slice();
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function uniqueNormalized(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const clean = normalizeCricketTriviaText(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function buildPlayerAliases(
  name: string,
  extraAliases: readonly string[] | undefined,
  blockedTokens: Set<string>,
  surnameCounts: Map<string, number>
): string[] {
  const candidates: string[] = [name];
  if (extraAliases) {
    for (const a of extraAliases) {
      candidates.push(a);
    }
  }
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    const surname = normalizeCricketTriviaText(parts[parts.length - 1]);
    if (surname.length >= 4 && (surnameCounts.get(surname) ?? 0) === 1) {
      candidates.push(surname);
    }
  }
  return uniqueNormalized(candidates).filter((alias) => !blockedTokens.has(alias));
}

function buildTeamAliases(team: string, league: CricketLeagueId): string[] {
  const map = league === 'INTERNATIONAL' ? INTL_COUNTRY_ALIASES : IPL_TEAM_ALIASES;
  const extras = map[team] ?? [];
  return uniqueNormalized([team, ...extras]);
}

function buildSurnameCounts(players: readonly { name: string }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of players) {
    const parts = p.name.trim().split(/\s+/);
    if (parts.length >= 2) {
      const surname = normalizeCricketTriviaText(parts[parts.length - 1]);
      if (surname) counts.set(surname, (counts.get(surname) ?? 0) + 1);
    }
  }
  return counts;
}

function buildGlobalPlayerAliasMap(
  players: readonly { name: string; aliases?: readonly string[] }[],
  surnameCounts: Map<string, number>
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const p of players) {
    map.set(p.name, buildPlayerAliases(p.name, p.aliases, new Set(), surnameCounts));
  }
  return map;
}

function getSafePairAliases(
  winner: { name: string; aliases?: readonly string[] },
  loser: { name: string; aliases?: readonly string[] },
  surnameCounts: Map<string, number>
): string[] {
  const loserBlocked = new Set<string>(
    uniqueNormalized([loser.name, ...(loser.aliases ?? [])])
  );
  const loserParts = loser.name.trim().split(/\s+/);
  if (loserParts.length >= 2) {
    loserBlocked.add(normalizeCricketTriviaText(loserParts[loserParts.length - 1]));
  }
  // Never strip the winner's own exact full name.
  const winnerNorm = normalizeCricketTriviaText(winner.name);
  const raw = buildPlayerAliases(winner.name, winner.aliases, new Set(), surnameCounts);
  return raw.filter((alias) => alias === winnerNorm || !loserBlocked.has(alias));
}

function orderPair<T extends { name: string }>(
  winner: T,
  loser: T,
  salt: string
): [T, T] {
  const flip = (stableHash(`${winner.name}|${loser.name}|${salt}`) & 1) === 1;
  return flip ? [loser, winner] : [winner, loser];
}

/** The role with its article, such as "an all-rounder". */
function formatRolePhrase(role: CricketRole): string {
  return `${role === 'ALL' ? 'an' : 'a'} ${ROLE_LABELS[role]}`;
}

function buildInternationalCuratedQuestions(
  playerAliasMap: Map<string, string[]>
): CricketTriviaQuestion[] {
  const out: CricketTriviaQuestion[] = [];
  const push = (q: Omit<CricketTriviaQuestion, 'league' | 'curated'>) => {
    out.push({ ...q, league: 'INTERNATIONAL', curated: true });
  };

  const pAliases = (name: string, extra?: string[]): string[] =>
    uniqueNormalized([name, ...(playerAliasMap.get(name) ?? []), ...(extra ?? [])]);

  // 1. ICC Men's ODI World Cup (1975–2023)
  for (const wc of ODI_WORLD_CUPS) {
    const diff: TriviaDifficulty = wc.year >= 2011 ? 'EASY' : wc.year >= 1996 ? 'MEDIUM' : 'HARD';
    push({
      id: `ci-cur-odi-win-${wc.year}`,
      category: 'ODI World Cup',
      difficulty: diff,
      answerKind: 'TEAM',
      prompt: `Which country won the ${wc.year} ICC Men's ODI Cricket World Cup?`,
      correctAnswer: wc.winner,
      acceptedAliases: buildTeamAliases(wc.winner, 'INTERNATIONAL'),
      hint: `They defeated ${wc.runnerUp} in the final.`,
      explanation: `${wc.winner}, captained by ${wc.winningCaptain}, beat ${wc.runnerUp} to win the ${wc.year} ODI World Cup.`,
    });
    push({
      id: `ci-cur-odi-ru-${wc.year}`,
      category: 'ODI World Cup',
      difficulty: wc.year >= 2015 ? 'MEDIUM' : 'HARD',
      answerKind: 'TEAM',
      prompt: `Which country finished as runners-up to ${wc.winner} in the ${wc.year} ICC Men's ODI World Cup?`,
      correctAnswer: wc.runnerUp,
      acceptedAliases: buildTeamAliases(wc.runnerUp, 'INTERNATIONAL'),
      hint: `Their captain in the final was ${wc.runnerUpCaptain}.`,
      explanation: `${wc.runnerUp} reached the ${wc.year} ODI World Cup final under ${wc.runnerUpCaptain}, losing to ${wc.winner}.`,
    });
    push({
      id: `ci-cur-odi-cap-${wc.year}`,
      category: 'World Cup Captains',
      difficulty: wc.year >= 2003 ? 'MEDIUM' : 'HARD',
      answerKind: 'PLAYER',
      prompt: `Who captained ${wc.winner} to victory in the ${wc.year} ICC Men's ODI World Cup?`,
      correctAnswer: wc.winningCaptain,
      acceptedAliases: pAliases(wc.winningCaptain),
      hint: `They led ${wc.winner} against ${wc.runnerUp} in the final.`,
      explanation: `${wc.winningCaptain} lifted the ${wc.year} ODI World Cup trophy as captain of ${wc.winner}.`,
    });
    push({
      id: `ci-cur-odi-rucap-${wc.year}`,
      category: 'World Cup Captains',
      difficulty: 'HARD',
      answerKind: 'PLAYER',
      prompt: `Who captained ${wc.runnerUp} in the ${wc.year} ICC Men's ODI World Cup final against ${wc.winner}?`,
      correctAnswer: wc.runnerUpCaptain,
      acceptedAliases: pAliases(wc.runnerUpCaptain),
      hint: `He led ${wc.runnerUp} during the tournament hosted in ${wc.host}.`,
      explanation: `${wc.runnerUpCaptain} captained ${wc.runnerUp} to the ${wc.year} ODI World Cup final.`,
    });
    if (wc.playerOfTournament && wc.playerOfTournamentTeam) {
      push({
        id: `ci-cur-odi-pott-${wc.year}`,
        category: 'ICC Awards',
        difficulty: wc.year >= 2011 ? 'MEDIUM' : 'HARD',
        answerKind: 'PLAYER',
        prompt: `Who won Player of the Tournament at the ${wc.year} ICC Men's ODI World Cup?`,
        correctAnswer: wc.playerOfTournament,
        acceptedAliases: pAliases(wc.playerOfTournament),
        hint: `This cricketer represented ${wc.playerOfTournamentTeam}.`,
        explanation: `${wc.playerOfTournament} (${wc.playerOfTournamentTeam}) was named Player of the Tournament at the ${wc.year} ODI World Cup.`,
      });
    }
  }

  // 2. ICC Men's T20 World Cup (2007–2026)
  for (const t20 of T20_WORLD_CUPS) {
    const diff: TriviaDifficulty = t20.year >= 2021 ? 'EASY' : t20.year >= 2012 ? 'MEDIUM' : 'HARD';
    push({
      id: `ci-cur-t20-win-${t20.year}`,
      category: 'T20 World Cup',
      difficulty: diff,
      answerKind: 'TEAM',
      prompt: `Which country won the ${t20.year} ICC Men's T20 World Cup?`,
      correctAnswer: t20.winner,
      acceptedAliases: buildTeamAliases(t20.winner, 'INTERNATIONAL'),
      hint: `They beat ${t20.runnerUp} in the final.`,
      explanation: `${t20.winner}, led by ${t20.winningCaptain}, defeated ${t20.runnerUp} to win the ${t20.year} T20 World Cup.`,
    });
    push({
      id: `ci-cur-t20-ru-${t20.year}`,
      category: 'T20 World Cup',
      difficulty: t20.year >= 2021 ? 'MEDIUM' : 'HARD',
      answerKind: 'TEAM',
      prompt: `Which team finished as runners-up to ${t20.winner} in the ${t20.year} ICC Men's T20 World Cup?`,
      correctAnswer: t20.runnerUp,
      acceptedAliases: buildTeamAliases(t20.runnerUp, 'INTERNATIONAL'),
      hint: `The final was played in ${t20.year} against ${t20.winner}.`,
      explanation: `${t20.runnerUp} lost to ${t20.winner} in the ${t20.year} ICC Men's T20 World Cup final.`,
    });
    push({
      id: `ci-cur-t20-cap-${t20.year}`,
      category: 'World Cup Captains',
      difficulty: t20.year >= 2021 ? 'EASY' : 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: `Who captained ${t20.winner} to win the ${t20.year} ICC Men's T20 World Cup?`,
      correctAnswer: t20.winningCaptain,
      acceptedAliases: pAliases(t20.winningCaptain),
      hint: `The final was against ${t20.runnerUp}.`,
      explanation: `${t20.winningCaptain} captained ${t20.winner} to the ${t20.year} T20 World Cup title.`,
    });
    push({
      id: `ci-cur-t20-pott-${t20.year}`,
      category: 'ICC Awards',
      difficulty: t20.year >= 2021 ? 'MEDIUM' : 'HARD',
      answerKind: 'PLAYER',
      prompt: `Who won Player of the Tournament at the ${t20.year} ICC Men's T20 World Cup?`,
      correctAnswer: t20.playerOfTournament,
      acceptedAliases: pAliases(t20.playerOfTournament),
      hint: `They played for ${t20.playerOfTournamentTeam}.`,
      explanation: `${t20.playerOfTournament} (${t20.playerOfTournamentTeam}) won Player of the Tournament at the ${t20.year} T20 World Cup.`,
    });
  }

  // 3. ICC Champions Trophy (1998–2025)
  for (const ct of CHAMPIONS_TROPHIES) {
    if (ct.winners.length === 1 && ct.runnerUp) {
      const w = ct.winners[0];
      const cap = ct.winningCaptains[0];
      push({
        id: `ci-cur-ct-win-${ct.year}`,
        category: 'Champions Trophy',
        difficulty: ct.year >= 2013 ? 'EASY' : 'HARD',
        answerKind: 'TEAM',
        prompt: `Which country won the ${ct.year} ICC Champions Trophy?`,
        correctAnswer: w,
        acceptedAliases: buildTeamAliases(w, 'INTERNATIONAL'),
        hint: `They defeated ${ct.runnerUp} in the final (${ct.host}).`,
        explanation: `${w} beat ${ct.runnerUp} under ${cap} to win the ${ct.year} Champions Trophy.`,
      });
      push({
        id: `ci-cur-ct-ru-${ct.year}`,
        category: 'Champions Trophy',
        difficulty: ct.year >= 2013 ? 'MEDIUM' : 'HARD',
        answerKind: 'TEAM',
        prompt: `Which country were runners-up to ${w} in the ${ct.year} ICC Champions Trophy?`,
        correctAnswer: ct.runnerUp,
        acceptedAliases: buildTeamAliases(ct.runnerUp, 'INTERNATIONAL'),
        hint: `They lost the ${ct.year} final to ${w}.`,
        explanation: `${ct.runnerUp} finished runners-up to ${w} in the ${ct.year} ICC Champions Trophy.`,
      });
      push({
        id: `ci-cur-ct-cap-${ct.year}`,
        category: 'Champions Trophy',
        difficulty: ct.year >= 2013 ? 'MEDIUM' : 'HARD',
        answerKind: 'PLAYER',
        prompt: `Who captained ${w} to win the ${ct.year} ICC Champions Trophy?`,
        correctAnswer: cap,
        acceptedAliases: pAliases(cap),
        hint: `They beat ${ct.runnerUp} in the final.`,
        explanation: `${cap} led ${w} to the ${ct.year} Champions Trophy title.`,
      });
    }
  }

  // 4. ICC World Test Championship Finals (2021–2025)
  for (const wtc of WTC_FINALS) {
    push({
      id: `ci-cur-wtc-win-${wtc.year}`,
      category: 'World Test Championship',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: `Which country won the ${wtc.cycle} ICC World Test Championship final in ${wtc.year}?`,
      correctAnswer: wtc.winner,
      acceptedAliases: buildTeamAliases(wtc.winner, 'INTERNATIONAL'),
      hint: `Played at ${wtc.venue} against ${wtc.runnerUp}.`,
      explanation: `${wtc.winner}, led by ${wtc.winningCaptain}, defeated ${wtc.runnerUp} at ${wtc.venue}.`,
    });
    push({
      id: `ci-cur-wtc-cap-${wtc.year}`,
      category: 'World Test Championship',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: `Who captained ${wtc.winner} to victory in the ${wtc.year} ICC World Test Championship final?`,
      correctAnswer: wtc.winningCaptain,
      acceptedAliases: pAliases(wtc.winningCaptain),
      hint: `The final was held at ${wtc.venue}.`,
      explanation: `${wtc.winningCaptain} lifted the WTC mace for ${wtc.winner} in ${wtc.year}.`,
    });
    push({
      id: `ci-cur-wtc-rucap-${wtc.year}`,
      category: 'World Test Championship',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: `Who captained runners-up ${wtc.runnerUp} in the ${wtc.year} ICC World Test Championship final?`,
      correctAnswer: wtc.runnerUpCaptain,
      acceptedAliases: pAliases(wtc.runnerUpCaptain),
      hint: `They lost to ${wtc.winner} at ${wtc.venue}.`,
      explanation: `${wtc.runnerUpCaptain} captained ${wtc.runnerUp} in the ${wtc.year} WTC final.`,
    });
  }

  // 5. Verified Milestone & Iconic International Single-Fact Questions
  const landmarks: Array<Omit<CricketTriviaQuestion, 'league' | 'curated'>> = [
    {
      id: 'ci-cur-lm-1',
      category: 'ICC Records',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: 'Which country has won the most ICC Men\'s ODI Cricket World Cup titles (six)?',
      correctAnswer: 'Australia',
      acceptedAliases: buildTeamAliases('Australia', 'INTERNATIONAL'),
      hint: 'Their titles came in 1987, 1999, 2003, 2007, 2015, and 2023.',
      explanation: 'Australia holds a record six Men\'s ODI World Cup titles.',
    },
    {
      id: 'ci-cur-lm-2',
      category: 'ICC Records',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: 'Which country won the first two Men\'s ODI Cricket World Cups in 1975 and 1979?',
      correctAnswer: 'West Indies',
      acceptedAliases: buildTeamAliases('West Indies', 'INTERNATIONAL'),
      hint: 'Captained by Clive Lloyd in both tournaments.',
      explanation: 'West Indies won back-to-back inaugural ODI World Cups in 1975 and 1979.',
    },
    {
      id: 'ci-cur-lm-3',
      category: 'World Cup Captains',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Who is the only captain to win the Men\'s ODI World Cup, T20 World Cup, and Champions Trophy?',
      correctAnswer: 'MS Dhoni',
      acceptedAliases: pAliases('MS Dhoni'),
      hint: 'He led India across all three ICC white-ball trophies between 2007 and 2013.',
      explanation: 'MS Dhoni won the 2007 T20 WC, 2011 ODI WC, and 2013 Champions Trophy as captain.',
    },
    {
      id: 'ci-cur-lm-4',
      category: 'ICC Awards',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Who is the only player to win two ICC Men\'s T20 World Cup Player of the Tournament awards (2014 and 2016)?',
      correctAnswer: 'Virat Kohli',
      acceptedAliases: pAliases('Virat Kohli'),
      hint: 'An Indian top-order batting great who also won the award at the 2023 ODI World Cup.',
      explanation: 'Virat Kohli won Player of the Tournament in both the 2014 and 2016 T20 World Cups.',
    },
    {
      id: 'ci-cur-lm-5',
      category: 'World Cup Captains',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Who is the only captain to win two ICC Men\'s T20 World Cup titles (2012 and 2016)?',
      correctAnswer: 'Daren Sammy',
      acceptedAliases: pAliases('Daren Sammy'),
      hint: 'He captained West Indies to both triumphs.',
      explanation: 'Daren Sammy led West Indies to T20 World Cup titles in 2012 and 2016.',
    },
    {
      id: 'ci-cur-lm-6',
      category: 'ICC Records',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: 'Which country won the first ICC Men\'s T20 World Cup in 2007?',
      correctAnswer: 'India',
      acceptedAliases: buildTeamAliases('India', 'INTERNATIONAL'),
      hint: 'They defeated Pakistan in the final in South Africa.',
      explanation: 'India won the inaugural 2007 ICC Men\'s T20 World Cup under MS Dhoni.',
    },
    {
      id: 'ci-cur-lm-7',
      category: 'ICC Records',
      difficulty: 'MEDIUM',
      answerKind: 'TEAM',
      prompt: 'Which country won the inaugural 1998 ICC KnockOut Trophy (later renamed Champions Trophy)?',
      correctAnswer: 'South Africa',
      acceptedAliases: buildTeamAliases('South Africa', 'INTERNATIONAL'),
      hint: 'Captained by Hansie Cronje in Bangladesh.',
      explanation: 'South Africa beat West Indies to win the inaugural 1998 tournament.',
    },
    {
      id: 'ci-cur-lm-8',
      category: 'ICC Records',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: 'Which country hosted the entire 2023 ICC Men\'s ODI World Cup solo for the first time?',
      correctAnswer: 'India',
      acceptedAliases: buildTeamAliases('India', 'INTERNATIONAL'),
      hint: 'Previously, they had co-hosted in 1987, 1996, and 2011.',
      explanation: 'India hosted the 2023 ODI World Cup solely for the first time in history.',
    },
    {
      id: 'ci-cur-lm-9',
      category: 'ICC Awards',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Who won Player of the Tournament in the very first edition that handed out the award (1992 ODI World Cup)?',
      correctAnswer: 'Martin Crowe',
      acceptedAliases: pAliases('Martin Crowe'),
      hint: 'He captained co-hosts New Zealand.',
      explanation: 'Martin Crowe of New Zealand won the inaugural Player of the Tournament award in 1992.',
    },
    {
      id: 'ci-cur-lm-10',
      category: 'ICC Records',
      difficulty: 'MEDIUM',
      answerKind: 'TEAM',
      prompt: 'Which country became the first to win three ICC Men\'s T20 World Cup titles (2007, 2024, and 2026)?',
      correctAnswer: 'India',
      acceptedAliases: buildTeamAliases('India', 'INTERNATIONAL'),
      hint: 'Their 2026 triumph came against New Zealand.',
      explanation: 'India became the first three-time Men\'s T20 World Cup champion in 2026.',
    },
    {
      id: 'ci-cur-lm-11',
      category: 'World Cup Captains',
      difficulty: 'HARD',
      answerKind: 'PLAYER',
      prompt: 'Which captain led Australia to two consecutive ICC Men\'s ODI World Cups (2003 and 2007) and two Champions Trophies (2006 and 2009)?',
      correctAnswer: 'Ricky Ponting',
      acceptedAliases: pAliases('Ricky Ponting'),
      hint: 'He batted at number three for Australia during their 2000s dominance.',
      explanation: 'Ricky Ponting captained Australia to four ICC global titles between 2003 and 2009.',
    },
    {
      id: 'ci-cur-lm-12',
      category: 'ICC Records',
      difficulty: 'MEDIUM',
      answerKind: 'TEAM',
      prompt: 'Which country won the 2023–25 ICC World Test Championship final at Lord\'s?',
      correctAnswer: 'South Africa',
      acceptedAliases: buildTeamAliases('South Africa', 'INTERNATIONAL'),
      hint: 'Captained by Temba Bavuma against defending champions Australia.',
      explanation: 'South Africa beat Australia at Lord\'s in 2025 to win their first WTC title.',
    },
  ];

  for (const lm of landmarks) push(lm);

  // 6. Country-vs-Country Full Member vs Associate pairs (TEAM answers across 30 countries)
  const fullCountries = Array.from(
    new Set(INTL_TRIVIA_PLAYERS.filter((p) => !p.isAssociate).map((p) => p.country))
  );
  const assocCountries = Array.from(
    new Set(INTL_TRIVIA_PLAYERS.filter((p) => p.isAssociate).map((p) => p.country))
  );
  const asianCountries = Array.from(
    new Set(INTL_TRIVIA_PLAYERS.filter((p) => p.isAsian).map((p) => p.country))
  );
  const nonAsianCountries = Array.from(
    new Set(INTL_TRIVIA_PLAYERS.filter((p) => !p.isAsian).map((p) => p.country))
  );

  for (let i = 0; i < fullCountries.length; i++) {
    for (let j = 0; j < assocCountries.length; j++) {
      const fm = fullCountries[i];
      const ac = assocCountries[j];
      const askAssociate = (i + j) % 2 === 0;
      const winner = askAssociate ? ac : fm;
      const [first, second] = orderPair({ name: fm }, { name: ac }, 'fm-ac');
      push({
        id: `ci-cur-nation-status-${i}-${j}`,
        category: 'ICC Nations',
        difficulty: askAssociate ? 'MEDIUM' : 'EASY',
        answerKind: 'TEAM',
        prompt: askAssociate
          ? `Between ${first.name} and ${second.name}, which is an ICC Associate member nation?`
          : `Between ${first.name} and ${second.name}, which holds ICC Full Member (Test) status?`,
        correctAnswer: winner,
        acceptedAliases: buildTeamAliases(winner, 'INTERNATIONAL'),
        hint: askAssociate
          ? 'Only 12 cricket nations hold Full Member status.'
          : 'Full Members compete in ICC Test cricket.',
        explanation: `${fm} is an ICC Full Member while ${ac} is an ICC Associate member.`,
      });
    }
  }

  for (let i = 0; i < asianCountries.length; i++) {
    for (let j = 0; j < nonAsianCountries.length; j++) {
      const a = asianCountries[i];
      const na = nonAsianCountries[j];
      if ((i + j) % 3 !== 0) continue;
      const [first, second] = orderPair({ name: a }, { name: na }, 'asia-team');
      push({
        id: `ci-cur-nation-asia-${i}-${j}`,
        category: 'ICC Regions',
        difficulty: 'EASY',
        answerKind: 'TEAM',
        prompt: `Between ${first.name} and ${second.name}, which cricket team belongs to the Asian Cricket region?`,
        correctAnswer: a,
        acceptedAliases: buildTeamAliases(a, 'INTERNATIONAL'),
        hint: 'Consider which nation is geographically part of Asia.',
        explanation: `${a} is an Asian cricket nation, while ${na} is outside Asia.`,
      });
    }
  }

  return out;
}

function buildIplCuratedQuestions(
  playerAliasMap: Map<string, string[]>
): CricketTriviaQuestion[] {
  const out: CricketTriviaQuestion[] = [];
  const push = (q: Omit<CricketTriviaQuestion, 'league' | 'curated'>) => {
    out.push({ ...q, league: 'IPL', curated: true });
  };

  const pAliases = (name: string): string[] =>
    uniqueNormalized([name, ...(playerAliasMap.get(name) ?? [])]);

  // 1. Season-by-season IPL History (2008–2026)
  for (const s of IPL_SEASONS) {
    const diff: TriviaDifficulty = s.year >= 2021 ? 'EASY' : s.year >= 2014 ? 'MEDIUM' : 'HARD';
    push({
      id: `cipl-cur-win-${s.year}`,
      category: 'IPL Champions',
      difficulty: diff,
      answerKind: 'TEAM',
      prompt: `Which franchise won the ${s.year} IPL title?`,
      correctAnswer: s.winner,
      acceptedAliases: buildTeamAliases(s.winner, 'IPL'),
      hint: `They beat ${s.runnerUp} in the final under captain ${s.winningCaptain}.`,
      explanation: `${s.winner}, led by ${s.winningCaptain}, defeated ${s.runnerUp} to win IPL ${s.year}.`,
    });
    push({
      id: `cipl-cur-ru-${s.year}`,
      category: 'IPL Champions',
      difficulty: s.year >= 2021 ? 'MEDIUM' : 'HARD',
      answerKind: 'TEAM',
      prompt: `Which franchise finished as runners-up to ${s.winner} in IPL ${s.year}?`,
      correctAnswer: s.runnerUp,
      acceptedAliases: buildTeamAliases(s.runnerUp, 'IPL'),
      hint: s.runnerUpCaptain
        ? `Their captain in the final was ${s.runnerUpCaptain}.`
        : `They lost the final to ${s.winner}.`,
      explanation: `${s.runnerUp} finished second behind ${s.winner} in the ${s.year} IPL season.`,
    });
    push({
      id: `cipl-cur-cap-${s.year}`,
      category: 'IPL Captains',
      difficulty: s.year >= 2020 ? 'EASY' : 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: `Who captained ${s.winner} to win the ${s.year} IPL trophy?`,
      correctAnswer: s.winningCaptain,
      acceptedAliases: pAliases(s.winningCaptain),
      hint: `They lifted the trophy after beating ${s.runnerUp}.`,
      explanation: `${s.winningCaptain} captained ${s.winner} to the ${s.year} IPL championship.`,
    });
    if (s.runnerUpCaptain) {
      push({
        id: `cipl-cur-rucap-${s.year}`,
        category: 'IPL Captains',
        difficulty: 'HARD',
        answerKind: 'PLAYER',
        prompt: `Who captained runners-up ${s.runnerUp} in the ${s.year} IPL final?`,
        correctAnswer: s.runnerUpCaptain,
        acceptedAliases: pAliases(s.runnerUpCaptain),
        hint: `They lost the final to ${s.winner}.`,
        explanation: `${s.runnerUpCaptain} led ${s.runnerUp} in the ${s.year} IPL final.`,
      });
    }
    push({
      id: `cipl-cur-oc-${s.year}`,
      category: 'Orange Cap',
      difficulty: s.year >= 2020 ? 'EASY' : s.year >= 2013 ? 'MEDIUM' : 'HARD',
      answerKind: 'PLAYER',
      prompt: `Who won the IPL Orange Cap in ${s.year} with ${s.orangeCapRuns} runs?`,
      correctAnswer: s.orangeCapPlayer,
      acceptedAliases: pAliases(s.orangeCapPlayer),
      hint: `They represented ${s.orangeCapTeam} that season.`,
      explanation: `${s.orangeCapPlayer} (${s.orangeCapTeam}) scored ${s.orangeCapRuns} runs to win the ${s.year} Orange Cap.`,
    });
    push({
      id: `cipl-cur-octeam-${s.year}`,
      category: 'Orange Cap',
      difficulty: 'MEDIUM',
      answerKind: 'TEAM',
      prompt: `Which franchise did ${s.year} IPL Orange Cap winner ${s.orangeCapPlayer} play for that season?`,
      correctAnswer: s.orangeCapTeam,
      acceptedAliases: buildTeamAliases(s.orangeCapTeam, 'IPL'),
      hint: `He scored ${s.orangeCapRuns} runs during the ${s.year} season.`,
      explanation: `${s.orangeCapPlayer} represented ${s.orangeCapTeam} when winning the ${s.year} Orange Cap.`,
    });
    push({
      id: `cipl-cur-pc-${s.year}`,
      category: 'Purple Cap',
      difficulty: s.year >= 2020 ? 'EASY' : s.year >= 2013 ? 'MEDIUM' : 'HARD',
      answerKind: 'PLAYER',
      prompt: `Who won the IPL Purple Cap in ${s.year} with ${s.purpleCapWickets} wickets?`,
      correctAnswer: s.purpleCapPlayer,
      acceptedAliases: pAliases(s.purpleCapPlayer),
      hint: `They bowled for ${s.purpleCapTeam} in ${s.year}.`,
      explanation: `${s.purpleCapPlayer} (${s.purpleCapTeam}) took ${s.purpleCapWickets} wickets to win the ${s.year} Purple Cap.`,
    });
    push({
      id: `cipl-cur-pcteam-${s.year}`,
      category: 'Purple Cap',
      difficulty: 'MEDIUM',
      answerKind: 'TEAM',
      prompt: `Which franchise did ${s.year} IPL Purple Cap winner ${s.purpleCapPlayer} represent that season?`,
      correctAnswer: s.purpleCapTeam,
      acceptedAliases: buildTeamAliases(s.purpleCapTeam, 'IPL'),
      hint: `He took ${s.purpleCapWickets} wickets in ${s.year}.`,
      explanation: `${s.purpleCapPlayer} represented ${s.purpleCapTeam} when winning the ${s.year} Purple Cap.`,
    });
    push({
      id: `cipl-cur-mvp-${s.year}`,
      category: 'IPL MVP',
      difficulty: s.year >= 2020 ? 'MEDIUM' : 'HARD',
      answerKind: 'PLAYER',
      prompt: `Who won the IPL Most Valuable Player (MVP) award in ${s.year}?`,
      correctAnswer: s.mvpPlayer,
      acceptedAliases: pAliases(s.mvpPlayer),
      hint: `${s.winner} lifted the trophy that season.`,
      explanation: `${s.mvpPlayer} was named Most Valuable Player of IPL ${s.year}.`,
    });
    if (s.emergingPlayer && s.emergingTeam) {
      push({
        id: `cipl-cur-emg-${s.year}`,
        category: 'IPL Emerging Player',
        difficulty: 'MEDIUM',
        answerKind: 'PLAYER',
        prompt: `Who won the IPL Emerging Player Award in ${s.year}?`,
        correctAnswer: s.emergingPlayer,
        acceptedAliases: pAliases(s.emergingPlayer),
        hint: `He played for ${s.emergingTeam} during IPL ${s.year}.`,
        explanation: `${s.emergingPlayer} (${s.emergingTeam}) won the ${s.year} IPL Emerging Player Award.`,
      });
    }
  }

  // 2. Franchise city, home ground, and title-count comparisons
  const byCity = IPL_FRANCHISES.filter((f) => f.shortCode !== 'DEC');
  for (const f of byCity) {
    push({
      id: `cipl-cur-ground-${f.shortCode}`,
      category: 'IPL Franchises',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: `Which IPL franchise plays its home matches at ${f.homeGround} in ${f.city}?`,
      correctAnswer: f.name,
      acceptedAliases: buildTeamAliases(f.name, 'IPL'),
      hint: `Their short code is ${f.shortCode}.`,
      explanation: `${f.name} (${f.shortCode}) plays at ${f.homeGround} in ${f.city}.`,
    });
  }

  for (let i = 0; i < IPL_FRANCHISES.length; i++) {
    for (let j = i + 1; j < IPL_FRANCHISES.length; j++) {
      const a = IPL_FRANCHISES[i];
      const b = IPL_FRANCHISES[j];
      if (a.titles.length !== b.titles.length) {
        const winner = a.titles.length > b.titles.length ? a : b;
        const loser = a.titles.length > b.titles.length ? b : a;
        const [first, second] = orderPair(winner, loser, 'ipl-titles');
        push({
          id: `cipl-cur-ftitles-${i}-${j}`,
          category: 'IPL Franchises',
          difficulty: 'EASY',
          answerKind: 'TEAM',
          prompt: `Between ${first.name} and ${second.name}, which franchise has won more IPL titles?`,
          correctAnswer: winner.name,
          acceptedAliases: buildTeamAliases(winner.name, 'IPL'),
          hint: 'One of these teams has lifted more championships through 2026.',
          explanation: `${winner.name} has ${winner.titles.length} IPL title(s), compared to ${loser.titles.length} for ${loser.name}.`,
        });
      }
      if (a.debutYear !== b.debutYear) {
        const older = a.debutYear < b.debutYear ? a : b;
        const newer = a.debutYear < b.debutYear ? b : a;
        const [first, second] = orderPair(older, newer, 'ipl-debut');
        push({
          id: `cipl-cur-fdebut-${i}-${j}`,
          category: 'IPL Franchises',
          difficulty: 'MEDIUM',
          answerKind: 'TEAM',
          prompt: `Between ${first.name} and ${second.name}, which franchise debuted earlier in the IPL?`,
          correctAnswer: older.name,
          acceptedAliases: buildTeamAliases(older.name, 'IPL'),
          hint: 'Compare whether each team was an original 2008 franchise or a later expansion side.',
          explanation: `${older.name} debuted in ${older.debutYear}, earlier than ${newer.name} (${newer.debutYear}).`,
        });
      }
    }
  }

  // 3. Landmark IPL records
  const iplLandmarks: Array<Omit<CricketTriviaQuestion, 'league' | 'curated'>> = [
    {
      id: 'cipl-cur-lm-1',
      category: 'IPL Records',
      difficulty: 'EASY',
      answerKind: 'PLAYER',
      prompt: 'Who holds the record for the most runs in a single IPL season (973 runs in 2016)?',
      correctAnswer: 'Virat Kohli',
      acceptedAliases: pAliases('Virat Kohli'),
      hint: 'He achieved this milestone for Royal Challengers Bengaluru.',
      explanation: 'Virat Kohli scored a record 973 runs in IPL 2016 for RCB.',
    },
    {
      id: 'cipl-cur-lm-2',
      category: 'IPL Records',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Which batter has won the most IPL Orange Caps (2015, 2017, and 2019)?',
      correctAnswer: 'David Warner',
      acceptedAliases: pAliases('David Warner'),
      hint: 'An Australian opener who captained Sunrisers Hyderabad to the 2016 title.',
      explanation: 'David Warner won a record three IPL Orange Caps with Sunrisers Hyderabad.',
    },
    {
      id: 'cipl-cur-lm-3',
      category: 'IPL Records',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Which player has won the most IPL Most Valuable Player (MVP) awards (2012, 2018, and 2024)?',
      correctAnswer: 'Sunil Narine',
      acceptedAliases: pAliases('Sunil Narine'),
      hint: 'A West Indian all-rounder who has starred for Kolkata Knight Riders.',
      explanation: 'Sunil Narine won three MVP awards for KKR in 2012, 2018, and 2024.',
    },
    {
      id: 'cipl-cur-lm-4',
      category: 'IPL Champions',
      difficulty: 'EASY',
      answerKind: 'TEAM',
      prompt: 'Which franchise won the very first IPL season in 2008?',
      correctAnswer: 'Rajasthan Royals',
      acceptedAliases: buildTeamAliases('Rajasthan Royals', 'IPL'),
      hint: 'Captained by Australian leg-spin legend Shane Warne.',
      explanation: 'Rajasthan Royals beat Chennai Super Kings to win the inaugural 2008 IPL.',
    },
    {
      id: 'cipl-cur-lm-5',
      category: 'IPL Records',
      difficulty: 'MEDIUM',
      answerKind: 'TEAM',
      prompt: 'Which franchise won back-to-back IPL titles in 2025 and 2026 under captain Rajat Patidar?',
      correctAnswer: 'Royal Challengers Bengaluru',
      acceptedAliases: buildTeamAliases('Royal Challengers Bengaluru', 'IPL'),
      hint: 'They defeated Punjab Kings in 2025 and Gujarat Titans in 2026.',
      explanation: 'Royal Challengers Bengaluru captured consecutive titles in 2025 and 2026.',
    },
    {
      id: 'cipl-cur-lm-6',
      category: 'IPL Records',
      difficulty: 'HARD',
      answerKind: 'PLAYER',
      prompt: 'Who swept the Orange Cap, MVP, and Emerging Player awards in the 2026 IPL season?',
      correctAnswer: 'Vaibhav Sooryavanshi',
      acceptedAliases: pAliases('Vaibhav Sooryavanshi'),
      hint: 'He scored 776 runs for Rajasthan Royals in IPL 2026.',
      explanation: 'Vaibhav Sooryavanshi of Rajasthan Royals won all three major awards in IPL 2026.',
    },
    {
      id: 'cipl-cur-lm-7',
      category: 'IPL Records',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Who won the first-ever IPL Orange Cap in 2008 with 616 runs?',
      correctAnswer: 'Shaun Marsh',
      acceptedAliases: pAliases('Shaun Marsh'),
      hint: 'An Australian left-hander playing for Punjab.',
      explanation: 'Shaun Marsh won the inaugural IPL Orange Cap in 2008.',
    },
    {
      id: 'cipl-cur-lm-8',
      category: 'IPL Records',
      difficulty: 'MEDIUM',
      answerKind: 'PLAYER',
      prompt: 'Who won the first-ever IPL Purple Cap in 2008 with 22 wickets?',
      correctAnswer: 'Sohail Tanvir',
      acceptedAliases: pAliases('Sohail Tanvir'),
      hint: 'A left-arm fast bowler for inaugural champions Rajasthan Royals.',
      explanation: 'Sohail Tanvir claimed 22 wickets in IPL 2008 to win the first Purple Cap.',
    },
  ];

  for (const lm of iplLandmarks) push(lm);
  return out;
}

function selectBalancedPool(
  curated: CricketTriviaQuestion[],
  buckets: Map<string, CricketTriviaQuestion[]>,
  targetTotal: number,
  seed: number
): CricketTriviaQuestion[] {
  const result: CricketTriviaQuestion[] = [];
  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();

  const tryAdd = (q: CricketTriviaQuestion): boolean => {
    const pKey = normalizeCricketTriviaText(q.prompt);
    if (!pKey || !q.correctAnswer.trim() || q.acceptedAliases.length === 0) return false;
    if (seenIds.has(q.id) || seenPrompts.has(pKey)) return false;
    seenIds.add(q.id);
    seenPrompts.add(pKey);
    result.push(q);
    return true;
  };

  // Always keep every verified curated question first.
  for (const q of curated) {
    tryAdd(q);
  }

  // Round-robin across shuffled category buckets so every category stays evenly represented.
  const bucketKeys = Array.from(buckets.keys()).sort();
  const shuffledBuckets = bucketKeys.map((key, idx) =>
    deterministicShuffle(buckets.get(key) ?? [], seed + idx * 7919)
  );
  const cursors = shuffledBuckets.map(() => 0);

  let progressed = true;
  while (result.length < targetTotal && progressed) {
    progressed = false;
    for (let b = 0; b < shuffledBuckets.length && result.length < targetTotal; b++) {
      const list = shuffledBuckets[b];
      while (cursors[b] < list.length) {
        const candidate = list[cursors[b]++];
        if (tryAdd(candidate)) {
          progressed = true;
          break;
        }
      }
    }
  }

  return result;
}

function pushBucket(
  buckets: Map<string, CricketTriviaQuestion[]>,
  key: string,
  q: CricketTriviaQuestion
) {
  let list = buckets.get(key);
  if (!list) {
    list = [];
    buckets.set(key, list);
  }
  list.push(q);
}

function hasAnyIccTrophy(p: IntlTriviaPlayer): boolean {
  return Boolean(p.odiWcWinner || p.t20WcWinner || p.ctWinner || p.wtcWinner);
}

function buildInternationalBank(): CricketTriviaQuestion[] {
  const players = INTL_TRIVIA_PLAYERS;
  const surnameCounts = buildSurnameCounts(players);
  const aliasMap = buildGlobalPlayerAliasMap(players, surnameCounts);
  const curated = buildInternationalCuratedQuestions(aliasMap);
  const buckets = new Map<string, CricketTriviaQuestion[]>();

  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      const pairKey = `${i}-${j}`;

      // 1. Country / Nationality comparison
      if (a.country !== b.country) {
        const askA = ((i * 31 + j * 17) & 1) === 0;
        const winner = askA ? a : b;
        const loser = askA ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-country');
        const diff: TriviaDifficulty = winner.isAssociate || loser.isAssociate ? 'MEDIUM' : 'EASY';
        pushBucket(buckets, 'Nationality', {
          id: `ci-nat-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'Nationality',
          difficulty: diff,
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which cricketer represents ${winner.country}?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: winner.isAssociate
            ? `One of these players represents an ICC Associate nation.`
            : `Think about ${winner.country}'s international squad.`,
          explanation: `${winner.name} represents ${winner.country}, whereas ${loser.name} plays for ${loser.country}.`,
        });
      }

      // 2. Asian vs Non-Asian nation
      if (a.isAsian !== b.isAsian) {
        const asian = a.isAsian ? a : b;
        const nonAsian = a.isAsian ? b : a;
        const [first, second] = orderPair(asian, nonAsian, 'ci-asia');
        pushBucket(buckets, 'Region', {
          id: `ci-reg-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'ICC Regions',
          difficulty: asian.isAssociate || nonAsian.isAssociate ? 'MEDIUM' : 'EASY',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which cricketer represents an Asian cricket nation?`,
          correctAnswer: asian.name,
          acceptedAliases: getSafePairAliases(asian, nonAsian, surnameCounts),
          hint: `One represents a nation in Asia; the other plays outside Asia.`,
          explanation: `${asian.name} represents ${asian.country} (Asian region), while ${nonAsian.name} represents ${nonAsian.country}.`,
        });
      }

      // 3. ICC Full Member vs Associate nation
      if (a.isAssociate !== b.isAssociate) {
        const assoc = a.isAssociate ? a : b;
        const full = a.isAssociate ? b : a;
        const askAssoc = ((i + j) & 1) === 0;
        const winner = askAssoc ? assoc : full;
        const loser = askAssoc ? full : assoc;
        const [first, second] = orderPair(winner, loser, 'ci-member');
        pushBucket(buckets, 'ICC Status', {
          id: `ci-stat-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'ICC Nations',
          difficulty: askAssoc ? 'MEDIUM' : 'EASY',
          answerKind: 'PLAYER',
          prompt: askAssoc
            ? `Between ${first.name} and ${second.name}, which player represents an ICC Associate nation?`
            : `Between ${first.name} and ${second.name}, which player represents an ICC Full Member (Test) nation?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: askAssoc
            ? 'Associate nations do not hold full ICC Test status.'
            : 'There are 12 ICC Full Member nations.',
          explanation: `${assoc.name} represents Associate nation ${assoc.country}; ${full.name} plays for Full Member ${full.country}.`,
        });
      }

      // 4. Primary Role comparison
      if (a.role !== b.role) {
        const askA = ((i + j * 3) & 1) === 0;
        const winner = askA ? a : b;
        const loser = askA ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-role');
        pushBucket(buckets, 'Player Roles', {
          id: `ci-role-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'Player Roles',
          difficulty: 'EASY',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who is primarily classified as ${formatRolePhrase(winner.role)}?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `The other cricketer is primarily ${formatRolePhrase(loser.role)}.`,
          explanation: `${winner.name} (${winner.country}) is ${formatRolePhrase(winner.role)}, while ${loser.name} is ${formatRolePhrase(loser.role)}.`,
        });
      }

      // 5. Batting Hand comparison (only when both verified)
      if (a.battingHand && b.battingHand && a.battingHand !== b.battingHand) {
        const askLeft = ((i + j) & 1) === 0;
        const winner = askLeft
          ? a.battingHand === 'Left' ? a : b
          : a.battingHand === 'Right' ? a : b;
        const loser = winner === a ? b : a;
        const winnerHand = winner === a ? a.battingHand : b.battingHand;
        const loserHand = winner === a ? b.battingHand : a.battingHand;
        const [first, second] = orderPair(winner, loser, 'ci-hand');
        pushBucket(buckets, 'Batting Style', {
          id: `ci-hand-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'Batting Style',
          difficulty: winner.isAssociate || loser.isAssociate ? 'HARD' : 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: askLeft
            ? `Between ${first.name} and ${second.name}, who bats left-handed?`
            : `Between ${first.name} and ${second.name}, who bats right-handed?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Check their stance at the crease in international cricket.`,
          explanation: `${winner.name} bats ${winnerHand.toLowerCase()}-handed, while ${loser.name} bats ${loserHand.toLowerCase()}-handed.`,
        });
      }

      // 6. Bowling Style comparison (Pace vs Spin, only when both verified)
      if (a.bowlingCategory && b.bowlingCategory && a.bowlingCategory !== b.bowlingCategory) {
        const askSpin = ((i * 7 + j) & 1) === 0;
        const winner = askSpin
          ? a.bowlingCategory === 'Spin' ? a : b
          : a.bowlingCategory === 'Pace' ? a : b;
        const loser = winner === a ? b : a;
        const winnerBowl = winner === a ? a.bowlingCategory : b.bowlingCategory;
        const loserBowl = winner === a ? b.bowlingCategory : a.bowlingCategory;
        const [first, second] = orderPair(winner, loser, 'ci-bowl');
        pushBucket(buckets, 'Bowling Style', {
          id: `ci-bowl-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'Bowling Style',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: askSpin
            ? `Between ${first.name} and ${second.name}, who is a spin bowler?`
            : `Between ${first.name} and ${second.name}, who is a pace (fast) bowler?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `One attacks with seam/pace; the other bowls spin.`,
          explanation: `${winner.name} bowls ${winnerBowl.toLowerCase()}, whereas ${loser.name} bowls ${loserBowl.toLowerCase()}.`,
        });
      }

      // 7. Era comparison (Legend vs Modern)
      if (a.era !== b.era) {
        const legend = a.era === 'Legend' ? a : b;
        const modern = a.era === 'Legend' ? b : a;
        const [first, second] = orderPair(legend, modern, 'ci-era');
        pushBucket(buckets, 'Cricket Eras', {
          id: `ci-era-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'Cricket Eras',
          difficulty: 'EASY',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which cricketer belongs to the Legend era rather than the modern era?`,
          correctAnswer: legend.name,
          acceptedAliases: getSafePairAliases(legend, modern, surnameCounts),
          hint: `Compare which player is retired or from an earlier generation.`,
          explanation: `${legend.name} is an all-time Legend era icon, while ${modern.name} represents the modern era.`,
        });
      }

      // 8. ICC Honors (ODI WC, T20 WC, Champions Trophy, WTC, Winning Captain, POTT)
      if (Boolean(a.odiWcWinner) !== Boolean(b.odiWcWinner)) {
        const winner = a.odiWcWinner ? a : b;
        const loser = a.odiWcWinner ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-odiwc');
        pushBucket(buckets, 'ODI World Cup Winners', {
          id: `ci-odiwc-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'ODI World Cup',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which player has won an ICC Men's ODI World Cup?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Check which player was part of an ODI World Cup-winning squad.`,
          explanation: `${winner.name} (${winner.country}) has won the ICC Men's ODI World Cup.`,
        });
      }

      if (Boolean(a.t20WcWinner) !== Boolean(b.t20WcWinner)) {
        const winner = a.t20WcWinner ? a : b;
        const loser = a.t20WcWinner ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-t20wc');
        pushBucket(buckets, 'T20 World Cup Winners', {
          id: `ci-t20wc-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'T20 World Cup',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which player has won an ICC Men's T20 World Cup?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `T20 World Cup editions run from 2007 through 2026.`,
          explanation: `${winner.name} (${winner.country}) won an ICC Men's T20 World Cup title.`,
        });
      }

      if (Boolean(a.ctWinner) !== Boolean(b.ctWinner)) {
        const winner = a.ctWinner ? a : b;
        const loser = a.ctWinner ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-ct');
        pushBucket(buckets, 'Champions Trophy Winners', {
          id: `ci-ct-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'Champions Trophy',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which player won an ICC Champions Trophy title?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Covers ICC Champions Trophy editions from 1998 to 2025.`,
          explanation: `${winner.name} (${winner.country}) lifted an ICC Champions Trophy title.`,
        });
      }

      if (Boolean(a.wtcWinner) !== Boolean(b.wtcWinner)) {
        const winner = a.wtcWinner ? a : b;
        const loser = a.wtcWinner ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-wtc');
        pushBucket(buckets, 'WTC Winners', {
          id: `ci-wtc-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'World Test Championship',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which player has won an ICC World Test Championship final?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Champions through 2025 are New Zealand (2021), Australia (2023), and South Africa (2025).`,
          explanation: `${winner.name} (${winner.country}) won an ICC World Test Championship final.`,
        });
      }

      if (Boolean(a.iccWinningCaptain) !== Boolean(b.iccWinningCaptain)) {
        const winner = a.iccWinningCaptain ? a : b;
        const loser = a.iccWinningCaptain ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-icccap');
        pushBucket(buckets, 'World Cup Captains', {
          id: `ci-icccap-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'World Cup Captains',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who captained their country to a senior ICC global trophy?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Includes ODI World Cup, T20 World Cup, Champions Trophy, and WTC winning skippers.`,
          explanation: `${winner.name} captained ${winner.country} to a senior ICC title.`,
        });
      }

      if (Boolean(a.iccPottWinner) !== Boolean(b.iccPottWinner)) {
        const winner = a.iccPottWinner ? a : b;
        const loser = a.iccPottWinner ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-pott');
        pushBucket(buckets, 'ICC Awards', {
          id: `ci-pott-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'ICC Awards',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who won Player of the Tournament at an ODI or T20 World Cup?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Covers official World Cup Player of the Tournament winners from 1992 to 2026.`,
          explanation: `${winner.name} (${winner.country}) earned Player of the Tournament honours at a World Cup.`,
        });
      }

      if (hasAnyIccTrophy(a) !== hasAnyIccTrophy(b)) {
        const winner = hasAnyIccTrophy(a) ? a : b;
        const loser = winner === a ? b : a;
        const [first, second] = orderPair(winner, loser, 'ci-anyicc');
        pushBucket(buckets, 'ICC Honors', {
          id: `ci-anyicc-${pairKey}`,
          league: 'INTERNATIONAL',
          category: 'ICC Records',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who has won at least one senior ICC global trophy?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Senior global trophies include the ODI WC, T20 WC, Champions Trophy, and WTC.`,
          explanation: `${winner.name} (${winner.country}) has lifted a senior ICC trophy.`,
        });
      }
    }
  }

  return selectBalancedPool(curated, buckets, TARGET_PER_LEAGUE, 20260711);
}

function buildIplBank(): CricketTriviaQuestion[] {
  const players = IPL_TRIVIA_PLAYERS;
  const surnameCounts = buildSurnameCounts(players);
  const aliasMap = buildGlobalPlayerAliasMap(players, surnameCounts);
  const curated = buildIplCuratedQuestions(aliasMap);
  const buckets = new Map<string, CricketTriviaQuestion[]>();

  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      const pairKey = `${i}-${j}`;

      // 1. Indian vs Overseas player
      if (a.isIndian !== b.isIndian) {
        const askOverseas = ((i + j) & 1) === 0;
        const winner = askOverseas ? (a.isIndian ? b : a) : (a.isIndian ? a : b);
        const loser = winner === a ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-ind');
        pushBucket(buckets, 'Indian vs Overseas', {
          id: `cipl-ind-${pairKey}`,
          league: 'IPL',
          category: 'IPL Eligibility',
          difficulty: 'EASY',
          answerKind: 'PLAYER',
          prompt: askOverseas
            ? `Between ${first.name} and ${second.name}, which player occupies an Overseas (non-Indian) slot in the IPL?`
            : `Between ${first.name} and ${second.name}, which player is a domestic Indian cricketer in the IPL?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `IPL playing XIs allow at most four Overseas players.`,
          explanation: `${winner.name} represents ${winner.country}, whereas ${loser.name} represents ${loser.country}.`,
        });
      }

      // 2. Nationality comparison
      if (a.country !== b.country) {
        const askA = ((i * 19 + j * 7) & 1) === 0;
        const winner = askA ? a : b;
        const loser = askA ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-nat');
        pushBucket(buckets, 'Nationality', {
          id: `cipl-nat-${pairKey}`,
          league: 'IPL',
          category: 'Nationality',
          difficulty: winner.country === 'India' || loser.country === 'India' ? 'EASY' : 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which IPL player represents ${winner.country} internationally?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Think about each star's national team.`,
          explanation: `${winner.name} plays internationally for ${winner.country}, while ${loser.name} plays for ${loser.country}.`,
        });
      }

      // 3. Franchise association (explicitly framed as most famously associated / iconic franchise)
      if (a.iconicTeam !== b.iconicTeam) {
        const askA = ((i + j * 5) & 1) === 0;
        const winner = askA ? a : b;
        const loser = askA ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-team');
        pushBucket(buckets, 'Franchise Icons', {
          id: `cipl-team-${pairKey}`,
          league: 'IPL',
          category: 'IPL Franchises',
          difficulty: winner.isOneClubIcon ? 'EASY' : 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: winner.isOneClubIcon
            ? `Between ${first.name} and ${second.name}, which player is a flagship ${winner.iconicTeam} star in the IPL?`
            : `Between ${first.name} and ${second.name}, who is most famously associated with ${winner.iconicTeam} in the IPL?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Their rival in this matchup is most associated with ${loser.iconicTeam}.`,
          explanation: `${winner.name} is closely identified with ${winner.iconicTeam}, while ${loser.name} is linked with ${loser.iconicTeam}.`,
        });
      }

      // 4. Primary Role comparison
      if (a.role !== b.role) {
        const askA = ((i * 3 + j) & 1) === 0;
        const winner = askA ? a : b;
        const loser = askA ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-role');
        pushBucket(buckets, 'Player Roles', {
          id: `cipl-role-${pairKey}`,
          league: 'IPL',
          category: 'Player Roles',
          difficulty: 'EASY',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who is primarily used as ${formatRolePhrase(winner.role)}?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `The other player is primarily ${formatRolePhrase(loser.role)}.`,
          explanation: `${winner.name} is ${formatRolePhrase(winner.role)}, while ${loser.name} is ${formatRolePhrase(loser.role)}.`,
        });
      }

      // 5. Batting Hand comparison
      if (a.battingHand && b.battingHand && a.battingHand !== b.battingHand) {
        const askLeft = ((i + j * 11) & 1) === 0;
        const winner = askLeft
          ? a.battingHand === 'Left' ? a : b
          : a.battingHand === 'Right' ? a : b;
        const loser = winner === a ? b : a;
        const winnerHand = winner === a ? a.battingHand : b.battingHand;
        const loserHand = winner === a ? b.battingHand : a.battingHand;
        const [first, second] = orderPair(winner, loser, 'cipl-hand');
        pushBucket(buckets, 'Batting Style', {
          id: `cipl-hand-${pairKey}`,
          league: 'IPL',
          category: 'Batting Style',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: askLeft
            ? `Between ${first.name} and ${second.name}, who bats left-handed in the IPL?`
            : `Between ${first.name} and ${second.name}, who bats right-handed in the IPL?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Picture their batting stance at the crease.`,
          explanation: `${winner.name} is a ${winnerHand.toLowerCase()}-handed batter, while ${loser.name} bats ${loserHand.toLowerCase()}-handed.`,
        });
      }

      // 6. Bowling Style comparison (Pace vs Spin)
      if (a.bowlingCategory && b.bowlingCategory && a.bowlingCategory !== b.bowlingCategory) {
        const askSpin = ((i * 5 + j * 3) & 1) === 0;
        const winner = askSpin
          ? a.bowlingCategory === 'Spin' ? a : b
          : a.bowlingCategory === 'Pace' ? a : b;
        const loser = winner === a ? b : a;
        const winnerBowl = winner === a ? a.bowlingCategory : b.bowlingCategory;
        const loserBowl = winner === a ? b.bowlingCategory : a.bowlingCategory;
        const [first, second] = orderPair(winner, loser, 'cipl-bowl');
        pushBucket(buckets, 'Bowling Style', {
          id: `cipl-bowl-${pairKey}`,
          league: 'IPL',
          category: 'Bowling Style',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: askSpin
            ? `Between ${first.name} and ${second.name}, who bowls spin in the IPL?`
            : `Between ${first.name} and ${second.name}, who bowls pace (fast) in the IPL?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `One is a spinner and the other is a fast/medium-pace bowler.`,
          explanation: `${winner.name} bowls ${winnerBowl.toLowerCase()}, while ${loser.name} bowls ${loserBowl.toLowerCase()}.`,
        });
      }

      // 7. Era comparison (Legend vs Modern)
      if (a.era !== b.era) {
        const legend = a.era === 'Legend' ? a : b;
        const modern = a.era === 'Legend' ? b : a;
        const [first, second] = orderPair(legend, modern, 'cipl-era');
        pushBucket(buckets, 'IPL Eras', {
          id: `cipl-era-${pairKey}`,
          league: 'IPL',
          category: 'IPL Eras',
          difficulty: 'EASY',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who is an earlier-era IPL Legend?`,
          correctAnswer: legend.name,
          acceptedAliases: getSafePairAliases(legend, modern, surnameCounts),
          hint: `Compare which star belongs to an earlier IPL generation.`,
          explanation: `${legend.name} is an IPL Legend-era star, while ${modern.name} belongs to the modern era.`,
        });
      }

      // 8. Orange Cap / Purple Cap / MVP / Emerging / Winning Captain / Title Winner
      const aOc = Boolean(a.orangeCapYears?.length);
      const bOc = Boolean(b.orangeCapYears?.length);
      if (aOc !== bOc) {
        const winner = aOc ? a : b;
        const loser = aOc ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-oc');
        pushBucket(buckets, 'Orange Cap', {
          id: `cipl-oc-${pairKey}`,
          league: 'IPL',
          category: 'Orange Cap',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which player has won an IPL Orange Cap?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `The Orange Cap goes to the season's highest run-scorer.`,
          explanation: `${winner.name} won the IPL Orange Cap in ${winner.orangeCapYears!.join(', ')}.`,
        });
      }

      const aPc = Boolean(a.purpleCapYears?.length);
      const bPc = Boolean(b.purpleCapYears?.length);
      if (aPc !== bPc) {
        const winner = aPc ? a : b;
        const loser = aPc ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-pc');
        pushBucket(buckets, 'Purple Cap', {
          id: `cipl-pc-${pairKey}`,
          league: 'IPL',
          category: 'Purple Cap',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which player has won an IPL Purple Cap?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `The Purple Cap goes to the season's leading wicket-taker.`,
          explanation: `${winner.name} won the IPL Purple Cap in ${winner.purpleCapYears!.join(', ')}.`,
        });
      }

      const aMvp = Boolean(a.mvpYears?.length);
      const bMvp = Boolean(b.mvpYears?.length);
      if (aMvp !== bMvp) {
        const winner = aMvp ? a : b;
        const loser = aMvp ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-mvp');
        pushBucket(buckets, 'IPL MVP', {
          id: `cipl-mvp-${pairKey}`,
          league: 'IPL',
          category: 'IPL MVP',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who has won the IPL Most Valuable Player (MVP) award?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Covers official IPL MVP winners from 2008 through 2026.`,
          explanation: `${winner.name} won the IPL MVP award in ${winner.mvpYears!.join(', ')}.`,
        });
      }

      const aEmg = Boolean(a.emergingYears?.length);
      const bEmg = Boolean(b.emergingYears?.length);
      if (aEmg !== bEmg) {
        const winner = aEmg ? a : b;
        const loser = aEmg ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-emg');
        pushBucket(buckets, 'IPL Emerging Player', {
          id: `cipl-emg-${pairKey}`,
          league: 'IPL',
          category: 'IPL Emerging Player',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who won an IPL Emerging Player Award between 2022 and 2026?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `The Emerging Player Award honours the breakout young star of each IPL season.`,
          explanation: `${winner.name} won the IPL Emerging Player Award in ${winner.emergingYears!.join(', ')}.`,
        });
      }

      if (Boolean(a.iplWinningCaptain) !== Boolean(b.iplWinningCaptain)) {
        const winner = a.iplWinningCaptain ? a : b;
        const loser = a.iplWinningCaptain ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-wcap');
        pushBucket(buckets, 'IPL Captains', {
          id: `cipl-wcap-${pairKey}`,
          league: 'IPL',
          category: 'IPL Captains',
          difficulty: 'MEDIUM',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, who has captained a team to an IPL championship?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Covers title-winning IPL captains from 2008 through 2026.`,
          explanation: `${winner.name} is an IPL-winning captain.`,
        });
      }

      if (Boolean(a.iplTitleWinner) !== Boolean(b.iplTitleWinner)) {
        const winner = a.iplTitleWinner ? a : b;
        const loser = a.iplTitleWinner ? b : a;
        const [first, second] = orderPair(winner, loser, 'cipl-champ');
        pushBucket(buckets, 'IPL Champions', {
          id: `cipl-champ-${pairKey}`,
          league: 'IPL',
          category: 'IPL Champions',
          difficulty: 'HARD',
          answerKind: 'PLAYER',
          prompt: `Between ${first.name} and ${second.name}, which player has lifted an IPL championship trophy?`,
          correctAnswer: winner.name,
          acceptedAliases: getSafePairAliases(winner, loser, surnameCounts),
          hint: `Includes championship-winning franchise squads through IPL 2026.`,
          explanation: `${winner.name} has been part of an IPL title-winning squad.`,
        });
      }
    }
  }

  return selectBalancedPool(curated, buckets, TARGET_PER_LEAGUE, 20260729);
}

let cachedIntlBank: CricketTriviaQuestion[] | null = null;
let cachedIplBank: CricketTriviaQuestion[] | null = null;
let cachedById: Map<string, CricketTriviaQuestion> | null = null;

function ensureBanksInitialized(): {
  INTERNATIONAL: CricketTriviaQuestion[];
  IPL: CricketTriviaQuestion[];
  byId: Map<string, CricketTriviaQuestion>;
} {
  if (!cachedIntlBank || !cachedIplBank || !cachedById) {
    cachedIntlBank = buildInternationalBank();
    cachedIplBank = buildIplBank();
    cachedById = new Map<string, CricketTriviaQuestion>();
    for (const q of cachedIntlBank) cachedById.set(q.id, q);
    for (const q of cachedIplBank) cachedById.set(q.id, q);
  }
  return {
    INTERNATIONAL: cachedIntlBank,
    IPL: cachedIplBank,
    byId: cachedById,
  };
}

export function getCricketTriviaPool(
  league: CricketLeagueId,
  difficulty?: TriviaDifficulty
): readonly CricketTriviaQuestion[] {
  const banks = ensureBanksInitialized();
  const list = banks[league];
  if (!difficulty) return list;
  return list.filter((q) => q.difficulty === difficulty);
}

export function getCricketTriviaQuestionById(id: string): CricketTriviaQuestion | null {
  return ensureBanksInitialized().byId.get(id) ?? null;
}

export function isCricketTriviaAnswerCorrect(
  submittedRaw: string,
  question: CricketTriviaQuestion
): boolean {
  const norm = normalizeCricketTriviaText(submittedRaw);
  if (!norm) return false;
  const canonical = normalizeCricketTriviaText(question.correctAnswer);
  if (norm === canonical) return true;
  for (const alias of question.acceptedAliases) {
    if (norm === normalizeCricketTriviaText(alias)) return true;
  }
  return false;
}

export function pickCricketTriviaQuestion(
  league: CricketLeagueId,
  difficulty: TriviaDifficulty,
  usedIds?: Set<string>
): CricketTriviaQuestion | null {
  const pool = getCricketTriviaPool(league, difficulty);
  if (pool.length === 0) return null;

  const available = usedIds ? pool.filter((q) => !usedIds.has(q.id)) : pool;
  const source = available.length > 0 ? available : pool;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx] ?? null;
}

export function getCricketTriviaBankStats(): CricketTriviaBankStats {
  const banks = ensureBanksInitialized();
  const countDifficulty = (list: CricketTriviaQuestion[]): Record<TriviaDifficulty, number> => {
    const out: Record<TriviaDifficulty, number> = { EASY: 0, MEDIUM: 0, HARD: 0 };
    for (const q of list) out[q.difficulty] += 1;
    return out;
  };
  const countCategories = (list: CricketTriviaQuestion[]): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const q of list) out[q.category] = (out[q.category] ?? 0) + 1;
    return out;
  };

  return {
    total: banks.INTERNATIONAL.length + banks.IPL.length,
    byLeague: {
      INTERNATIONAL: banks.INTERNATIONAL.length,
      IPL: banks.IPL.length,
    },
    byDifficulty: {
      INTERNATIONAL: countDifficulty(banks.INTERNATIONAL),
      IPL: countDifficulty(banks.IPL),
    },
    curatedByLeague: {
      INTERNATIONAL: banks.INTERNATIONAL.filter((q) => q.curated).length,
      IPL: banks.IPL.filter((q) => q.curated).length,
    },
    categoriesByLeague: {
      INTERNATIONAL: countCategories(banks.INTERNATIONAL),
      IPL: countCategories(banks.IPL),
    },
  };
}
