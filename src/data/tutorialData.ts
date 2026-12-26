import {
  getLeagueCatalog,
  getLeagueLegends,
  type PlayerCard,
  type Position,
} from './gddData';
import { getCardRarityKey, type CardRarityKey } from './playerMetadata';
import type { PowerCardId } from './powerCardsRegistry';

export type TutorialTrack = 'all' | 'basics' | 'mystery' | 'auction';

export type TutorialLessonId =
  | 'squad-ranks'
  | 'hot-player'
  | 'power-cards'
  | 'mystery-loop'
  | 'mystery-abilities'
  | 'auction-bidding'
  | 'auction-roulette';

export interface TutorialLessonMeta {
  id: TutorialLessonId;
  number: number;
  track: Exclude<TutorialTrack, 'all'>;
  trackLabel: string;
  title: string;
  subtitle: string;
  duration: string;
  objective: string;
  keyRules: readonly { heading: string; detail: string }[];
  proTip: string;
}

export const TUTORIAL_LESSONS: readonly TutorialLessonMeta[] = [
  {
    id: 'squad-ranks',
    number: 1,
    track: 'basics',
    trackLabel: 'Core Basics',
    title: 'Your Starting XI & Card Ranks',
    subtitle: 'Build a legal 11-player squad and upgrade player tiers to score points.',
    duration: '1 min',
    objective: 'Swap the incoming Elite Striker into the legal ATK slot to boost your squad score.',
    keyRules: [
      {
        heading: '11-Player Legal Formation',
        detail: 'Every squad holds exactly 11 unique players (GK, DEF, MID, ATK). No duplicates exist across any manager.',
      },
      {
        heading: 'Position Matching',
        detail: 'Incoming players only replace matching positions—or shift your squad into another legal formation.',
      },
      {
        heading: 'Card Tier Values',
        detail: 'Bronze 1 pt · Silver 3 pts · Gold 5 pts · Elite 7 pts · Legend 10 pts.',
      },
    ],
    proTip: 'Upgrading a 1-point Bronze into a 7-point Elite yields an instant +6 point swing without changing your formation.',
  },
  {
    id: 'hot-player',
    number: 2,
    track: 'basics',
    trackLabel: 'Core Basics',
    title: 'Hot Player & Club Teammates',
    subtitle: 'Collect players from the Hot Player’s club to unlock victory and bonus points.',
    duration: '1 min',
    objective: 'Scout the right club teammate to reach 3/3 Hot Teammates and unlock Final Whistle.',
    keyRules: [
      {
        heading: 'Unownable Centerpiece',
        detail: 'Each match assigns one Hot Player. Nobody can draft or own the Hot Player card itself.',
      },
      {
        heading: '3 Teammates to Win',
        detail: 'You must hold at least 3 players from the Hot Player’s club to blow the Final Whistle.',
      },
      {
        heading: 'Synergy Point Bonuses',
        detail: 'Holding 4 Hot Teammates grants +10 bonus points; holding 5 or more grants +20 bonus points.',
      },
    ],
    proTip: 'Check club names closely—teammates match by club, not nationality. Reaching 4 teammates can push you over 85 points fast.',
  },
  {
    id: 'power-cards',
    number: 3,
    track: 'basics',
    trackLabel: 'Core Basics',
    title: 'Power Cards & Legend Trades',
    subtitle: 'Turn club or nation trios into 10-point Legends and stack passive bonus powers.',
    duration: '1 min',
    objective: 'Activate Clubside to trade 1 of 3 same-club teammates for a 10-point Legend.',
    keyRules: [
      {
        heading: 'Trade Cards (Clubside & Countrymen)',
        detail: 'Hold 3+ players from the same club (Clubside) or same country (Countrymen) to trade 1 for an available 10-pt Legend.',
      },
      {
        heading: 'Automatic Bonus Powers',
        detail: 'EliteSquad (+5), Rising Sun (+10), Savannah (+10), Vikings (+10), Panamerica (+10), and Euroforce (+10) apply while conditions hold.',
      },
      {
        heading: 'Dynamic Scoring',
        detail: 'Bonus points stay active only while your squad keeps the required players—swapping one out removes that bonus.',
      },
    ],
    proTip: 'Clubside only trades away 1 of your 3 teammates; the other 2 remain in your XI to keep synergy intact.',
  },
  {
    id: 'mystery-loop',
    number: 4,
    track: 'mystery',
    trackLabel: 'Mystery Mode',
    title: 'Mystery Mode: Draw, Reveal & Win',
    subtitle: 'Uncover 5 Gold+ players to reveal the hidden Hot Player, then finish on your terms.',
    duration: '2 min',
    objective: 'Draw a Gold+ card, slot it in to reach 5/5 Gold+ and reveal the Hot Player, then call Final Whistle.',
    keyRules: [
      {
        heading: 'Shared Deck & Discard',
        detail: 'Start with 11 hidden cards. On your turn, draw from GK, DEF, MID, or ATK decks—or claim the top discard card.',
      },
      {
        heading: '5 Gold+ Reveals Hot Player',
        detail: 'Collecting 5 Gold, Elite, or Legend players reveals the Hot Player to you—and immediately ends that turn.',
      },
      {
        heading: 'Two Manual Win Paths',
        detail: 'Press Final Whistle at 85+ pts & 3 Hot Teammates, or press 100 KO Whistle at 100+ pts. Matches never end automatically.',
      },
    ],
    proTip: 'Because Mystery Mode never auto-ends, you can choose whether to blow the whistle immediately or chase an extra bonus first.',
  },
  {
    id: 'mystery-abilities',
    number: 5,
    track: 'mystery',
    trackLabel: 'Mystery Mode',
    title: 'Hot Rush & Snatch Abilities',
    subtitle: 'Master Mystery Mode’s two once-per-match tactical weapons.',
    duration: '2 min',
    objective: 'Test both Hot Rush (free Hot Teammate pick) and Snatch (steal a rival’s Hot Teammate).',
    keyRules: [
      {
        heading: 'Hot Rush (1x · Free)',
        detail: 'Unlocks once you reveal your Hot Player. Reveals hidden Hot Teammates by position—pick one to sign or skip.',
      },
      {
        heading: 'Snatch Unlock (1x · Free)',
        detail: 'Requires your Hot Player revealed plus 2+ active bonus power cards (Clubside and Countrymen do not count).',
      },
      {
        heading: 'Equal-or-Higher Exchange',
        detail: 'If your chosen rival holds a Hot Teammate, you acquire them and choose an equal-or-higher-tier card from your XI to send back.',
      },
    ],
    proTip: 'Snatch does not tell you which rival holds a Hot Teammate—watch who has been collecting players from the Hot Player’s club!',
  },
  {
    id: 'auction-bidding',
    number: 6,
    track: 'auction',
    trackLabel: 'Auction Mode',
    title: 'Auction Mode: Bidding & Open Discard',
    subtitle: 'Manage 1,500 coins, nominate targets, outbid rivals, and avoid bankruptcy.',
    duration: '2 min',
    objective: 'Nominate a target from the market, raise the bid to beat your rival, and slot them in.',
    keyRules: [
      {
        heading: 'Nominate & Bid (+25 · 10s)',
        detail: 'Start with 1,500 coins. Opening bids match tier: Bronze 25, Silver 50, Gold 100, Elite 200. Raises start at +25.',
      },
      {
        heading: 'Open Discard Bidding',
        detail: 'When you swap a new signing into your XI, the replaced player goes to Open Discard where rivals can bid on them.',
      },
      {
        heading: 'Win Target & Bankruptcy',
        detail: 'Reach 85+ points and 3 Hot Teammates to win (+20 winner bonus, -20 to rivals). Running out of coins eliminates you.',
      },
    ],
    proTip: 'Don’t burn your whole budget on one Elite early—keep coins ready for cheap Hot Teammates and Open Discard bargains.',
  },
  {
    id: 'auction-roulette',
    number: 7,
    track: 'auction',
    trackLabel: 'Auction Mode',
    title: 'Transfer Roulette & Victory Scoring',
    subtitle: 'Spend 200 coins once per match for 3 random league cards—with full freedom to decline.',
    duration: '1 min',
    objective: 'Spin Transfer Roulette for 200 coins, inspect all 3 cards, and either sign one or decline all.',
    keyRules: [
      {
        heading: 'Once Per Match · 200 Coins',
        detail: 'Draws 3 completely unbiased random players from the remaining league pool regardless of position or rarity.',
      },
      {
        heading: 'Sign One or Decline All',
        detail: 'Pick 1 card to replace a legal squad slot (no coins refunded for dropped card), or click Decline All to keep your squad.',
      },
      {
        heading: 'Final Match Scoring',
        detail: 'Calling Final Whistle awards +20 points to the winner and applies -20 points to every beaten opponent.',
      },
    ],
    proTip: 'Declining all 3 cards returns them to the pool and costs only the 200-coin entry fee—never downgrade your XI just because you spun.',
  },
];

const PROGRESS_STORAGE_KEY = 'squadbreak_tutorial_progress_v1';

export function loadCompletedLessons(): TutorialLessonId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set<string>(TUTORIAL_LESSONS.map((l) => l.id));
    return parsed.filter((id): id is TutorialLessonId => typeof id === 'string' && validIds.has(id));
  } catch {
    return [];
  }
}

export function saveCompletedLessons(ids: TutorialLessonId[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // Ignore storage quota errors
  }
}

export interface TutorialFixtureDeck {
  hotPlayer: PlayerCard;
  hotClubTeammates: PlayerCard[];
  nonHotPool: PlayerCard[];
  bronzeAtk: PlayerCard;
  eliteAtk: PlayerCard;
  sampleLineup4: { slotKey: string; position: Position; card: PlayerCard }[];
  clubTrio: PlayerCard[];
  legendReward: PlayerCard;
  mysteryDrawCard: PlayerCard;
  snatchTargetCard: PlayerCard;
  snatchOwnGold: PlayerCard;
  snatchOwnElite: PlayerCard;
  snatchOwnBronze: PlayerCard;
  auctionTarget: PlayerCard;
  rouletteOptions: PlayerCard[];
  bonusPowerPreview: PowerCardId[];
}

function findCard(
  pool: PlayerCard[],
  predicate: (c: PlayerCard) => boolean,
  used: Set<string>,
  fallbackPool?: PlayerCard[]
): PlayerCard {
  const match = pool.find((c) => !used.has(c.athleteId) && predicate(c));
  if (match) {
    used.add(match.athleteId);
    return match;
  }
  const fb = (fallbackPool ?? pool).find((c) => !used.has(c.athleteId)) ?? pool[0];
  used.add(fb.athleteId);
  return fb;
}

let cachedFixtures: TutorialFixtureDeck | null = null;

export function getTutorialFixtures(): TutorialFixtureDeck {
  if (cachedFixtures) return cachedFixtures;

  const catalog = getLeagueCatalog('Premier League', false);
  const legends = getLeagueLegends('Premier League');
  const used = new Set<string>();

  // Hot Player: prefer Haaland or top Elite from a rich club
  const hotPlayer =
    catalog.find((c) => c.name.toLowerCase().includes('haaland')) ??
    catalog.find((c) => getCardRarityKey(c) === 'ELITE') ??
    catalog[0];
  used.add(hotPlayer.athleteId);

  const sameClubPool = catalog.filter(
    (c) => c.club === hotPlayer.club && c.athleteId !== hotPlayer.athleteId
  );

  const hotClubTeammates: PlayerCard[] = [];
  const wantedPos: Position[] = ['MID', 'DEF', 'ATK', 'GK', 'MID'];
  for (const pos of wantedPos) {
    const pick = sameClubPool.find((c) => !used.has(c.athleteId) && c.position === pos);
    if (pick) {
      used.add(pick.athleteId);
      hotClubTeammates.push(pick);
    }
  }
  while (hotClubTeammates.length < 5) {
    const next = sameClubPool.find((c) => !used.has(c.athleteId));
    if (!next) break;
    used.add(next.athleteId);
    hotClubTeammates.push(next);
  }

  const otherClubPool = catalog.filter((c) => c.club !== hotPlayer.club);

  const bronzeAtk = findCard(
    otherClubPool,
    (c) => c.position === 'ATK' && (getCardRarityKey(c) === 'BRONZE' || getCardRarityKey(c) === 'SILVER'),
    used
  );
  const eliteAtk = findCard(
    otherClubPool,
    (c) => c.position === 'ATK' && getCardRarityKey(c) === 'ELITE',
    used
  );

  const gkCard = findCard(
    otherClubPool,
    (c) => c.position === 'GK' && getCardRarityKey(c) === 'GOLD',
    used
  );
  const defCard = findCard(
    otherClubPool,
    (c) => c.position === 'DEF' && getCardRarityKey(c) === 'GOLD',
    used
  );
  const midCard = findCard(
    otherClubPool,
    (c) => c.position === 'MID' && getCardRarityKey(c) === 'SILVER',
    used
  );

  // Pick a second rich club (e.g. Arsenal or Liverpool) for Clubside Trio
  const clubCounts = new Map<string, PlayerCard[]>();
  for (const c of otherClubPool) {
    if (used.has(c.athleteId)) continue;
    const list = clubCounts.get(c.club) ?? [];
    list.push(c);
    clubCounts.set(c.club, list);
  }
  const bestClubEntry = Array.from(clubCounts.entries()).sort((a, b) => b[1].length - a[1].length)[0];
  const clubTrio = (bestClubEntry?.[1] ?? otherClubPool).slice(0, 3);
  clubTrio.forEach((c) => used.add(c.athleteId));

  const legendReward =
    legends.find((l) => l.position === clubTrio[0]?.position) ??
    legends[0] ??
    eliteAtk;

  const mysteryDrawCard = findCard(
    otherClubPool,
    (c) => c.position === 'MID' && (getCardRarityKey(c) === 'GOLD' || getCardRarityKey(c) === 'ELITE'),
    used
  );

  const snatchTargetCard = hotClubTeammates[2] ?? hotClubTeammates[0];
  const snatchTargetRarity = getCardRarityKey(snatchTargetCard);
  const rarityOrder: Record<CardRarityKey, number> = {
    BRONZE: 1,
    SILVER: 2,
    GOLD: 3,
    ELITE: 4,
    LEGEND: 5,
  };
  const minRank = rarityOrder[snatchTargetRarity];

  const snatchOwnGold = findCard(
    otherClubPool,
    (c) => c.position === snatchTargetCard.position && rarityOrder[getCardRarityKey(c)] >= minRank,
    used
  );
  const snatchOwnElite = findCard(
    otherClubPool,
    (c) => c.position === snatchTargetCard.position && getCardRarityKey(c) === 'ELITE',
    used
  );
  const snatchOwnBronze = findCard(
    otherClubPool,
    (c) => c.position === snatchTargetCard.position && (getCardRarityKey(c) === 'BRONZE' || getCardRarityKey(c) === 'SILVER'),
    used
  );

  const auctionTarget = findCard(
    sameClubPool.length > 0 ? sameClubPool : otherClubPool,
    (c) => getCardRarityKey(c) === 'GOLD' || getCardRarityKey(c) === 'ELITE',
    used,
    otherClubPool
  );

  const roulette1 = findCard(otherClubPool, (c) => getCardRarityKey(c) === 'ELITE', used);
  const roulette2 =
    sameClubPool.find((c) => !used.has(c.athleteId)) ??
    findCard(otherClubPool, (c) => getCardRarityKey(c) === 'GOLD', used);
  used.add(roulette2.athleteId);
  const roulette3 = findCard(otherClubPool, (c) => getCardRarityKey(c) === 'SILVER', used);

  const nonHotPool = otherClubPool.filter((c) => !used.has(c.athleteId)).slice(0, 6);

  cachedFixtures = {
    hotPlayer,
    hotClubTeammates,
    nonHotPool,
    bronzeAtk,
    eliteAtk,
    sampleLineup4: [
      { slotKey: 'GK-0', position: 'GK', card: gkCard },
      { slotKey: 'DEF-0', position: 'DEF', card: defCard },
      { slotKey: 'MID-0', position: 'MID', card: midCard },
      { slotKey: 'ATK-0', position: 'ATK', card: bronzeAtk },
    ],
    clubTrio,
    legendReward,
    mysteryDrawCard,
    snatchTargetCard,
    snatchOwnGold,
    snatchOwnElite,
    snatchOwnBronze,
    auctionTarget,
    rouletteOptions: [roulette1, roulette2, roulette3],
    bonusPowerPreview: ['ELITE_SQUAD', 'VIKINGS', 'RISING_SUN', 'SAVANNAH', 'AMERICAN_CAPTAIN', 'EURO_GLORY'],
  };

  return cachedFixtures;
}
