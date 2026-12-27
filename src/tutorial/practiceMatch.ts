import {
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
  AUCTION_TRANSFER_ROULETTE_COST,
  getPlayerMarketPrice,
} from '../config/auctionConfig';
import { MODE_SCORING_RULES, TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { FORMATIONS, getLeagueCatalog, type PlayerCard, type Position } from '../data/gddData';
import { AUCTION_MODE_DEF, MYSTERY_MODE_DEF } from '../data/gameModesRegistry';
import { getCardRarityKey, type CardRarityKey } from '../data/playerMetadata';
import { scoreSinglePlayerSquad } from '../engine/matchEngine';
import { createInitialMatchPowerState } from '../engine/powerCardEngine';
import type {
  AuctionActiveLot,
  ClientWsMessage,
  HotRushEventSnapshot,
  MultiplayerRoomSnapshot,
  SnatchPendingSnapshot,
  SnatchResultSnapshot,
  SoccerMatchSnapshot,
} from '../types/multiplayer';
import { getActiveSnatchBonusPowerIds } from '../utils/mysterySnatch';

/**
 * The practice match behind the tutorial. It is a fixed script, not a real game: it builds the same room snapshot the
 * server sends, so the real arena draws it, and every step says which move comes next. It never reaches the ENDED
 * status, so nothing is saved to the manager's career.
 */
export type TutorialMode = 'mystery' | 'auction';

const LEAGUE = 'Premier League' as const;
const ME = 0;
const RIVALS = ['Leo', 'Maya', 'Sam'];
const NAMES = ['You', ...RIVALS];
const FORMATION = FORMATIONS.find((f) => f.code === '4-3-3') ?? FORMATIONS[0];
const HOT_CLUB = 'Manchester City';
const TARGET_POINTS = MODE_SCORING_RULES.MYSTERY.winningPointsTarget;

const BID_CLOCK_MS = AUCTION_BID_TURN_SECONDS * 1000;

type Slots = Record<string, PlayerCard | null>;

/** Finds players by name, or a similar one when the database changes. No player is used twice. */
function createCasting() {
  const pool = getLeagueCatalog(LEAGUE, false);
  const used = new Set<string>();
  return (name: string, position: Position, rarity: CardRarityKey, club?: string): PlayerCard => {
    const free = pool.filter((c) => !used.has(c.athleteId) && c.position === position);
    const card =
      free.find((c) => c.name === name) ??
      free.find((c) => getCardRarityKey(c) === rarity && (club ? c.club === club : c.club !== HOT_CLUB)) ??
      free[0];
    used.add(card.athleteId);
    return card;
  };
}

export interface PracticeState {
  mode: TutorialMode;
  hot: PlayerCard;
  slots: Slots;
  turn: number;
  activeSeat: number;
  // Mystery Mode
  drawn: PlayerCard | null;
  fromDiscard: boolean;
  discard: PlayerCard | null;
  hotRevealed: boolean;
  rushUsed: boolean;
  rush: HotRushEventSnapshot | null;
  snatchUsed: boolean;
  snatchPending: SnatchPendingSnapshot | null;
  snatchResult: SnatchResultSnapshot | null;
  // Auction Mode
  coins: number;
  market: PlayerCard[];
  openDiscard: PlayerCard | null;
  lot: AuctionActiveLot | null;
  rouletteUsed: boolean;
  roulette: { sessionId: string; startedAt: number; options: PlayerCard[] } | null;
}

type Change = (s: PracticeState) => Partial<PracticeState>;

export interface TutorialStep {
  title: string;
  text: string;
  /** What to light up. Several matches are lit as one box. */
  target?: string;
  /** What else stays bright, such as the card a move is about. */
  also?: string;
  /** Move the player makes in the arena. The step ends when the arena sends it. */
  move?: { type: ClientWsMessage['type']; change: Change };
  /** Button that only opens or closes something. The step ends when it is tapped. */
  tap?: boolean;
  /** Rivals play by themselves: wait this long, then change the match. The step ends after the last one. */
  rivals?: ReadonlyArray<readonly [ms: number, change: Change]>;
  /** Change made when the player presses Next. */
  onNext?: Change;
}

const put = (slots: Slots, key: string, card: PlayerCard): Slots => ({ ...slots, [key]: card });
const turnTo =
  (seat: number, extra: Partial<PracticeState> = {}): Change =>
  (s) => ({ activeSeat: seat, turn: s.turn + 1, ...extra });

function scoreSquad(s: PracticeState) {
  return scoreSinglePlayerSquad({
    mode: s.mode === 'mystery' ? MYSTERY_MODE_DEF : AUCTION_MODE_DEF,
    league: LEAGUE,
    pitchSlots: s.slots,
    formation: FORMATION,
    specialCard: s.hot,
    powerState: createInitialMatchPowerState(),
    isCaller: false,
    finishType: null,
    hotPlayerUnlocked: s.mode === 'auction' || s.hotRevealed,
  });
}

export function squadPoints(s: PracticeState): number {
  const score = scoreSquad(s);
  return score.baseSquadPoints + score.teammateBonusPoints + score.directBonusPoints;
}

/** A full-screen page over the match */
const OVERLAY = '.sbp--overlay';

const FORMATION_STEPS: TutorialStep[] = [
  { title: 'Get your formation', text: 'Tap the card to turn it over.', target: '.frm-deck', also: OVERLAY, tap: true },
  { title: 'This is your formation', text: 'Your 11 players fill these spots. Tap START.', target: '.frm-start', also: OVERLAY, tap: true },
  {
    title: 'Card points',
    text: 'Bronze 1, Silver 3, Gold 5, Elite 7, Legend 10. A better squad scores more.',
    target: '.sbp--overlay .sbp-worth',
  },
  {
    title: 'Ready to play',
    text: 'These are the rules of the match. Tap KICKOFF.',
    target: '.sbp--overlay .sbp-gold',
    also: OVERLAY,
    tap: true,
  },
];

const HOT_POP_BUTTON = '.sb-pop-wide .sb-modal-footer button:last-child';
const slotTarget = (key: string) => `.sb-pitch-stage [data-slot="${key}"]`;

function createMystery(): { start: PracticeState; steps: TutorialStep[] } {
  const cast = createCasting();
  const hot = cast('Erling Haaland', 'ATK', 'ELITE', HOT_CLUB);
  const start: Slots = {
    'GK-0': cast('Jordan Pickford', 'GK', 'ELITE'),
    'DEF-0': cast('Micky van de Ven', 'DEF', 'GOLD'),
    'DEF-1': cast('Joachim Andersen', 'DEF', 'SILVER'),
    'DEF-2': cast('Gabriel Gudmundsson', 'DEF', 'SILVER'),
    'DEF-3': cast('', 'DEF', 'BRONZE'),
    'MID-0': cast('Dejan Kulusevski', 'MID', 'GOLD'),
    'MID-1': cast('Wataru Endo', 'MID', 'SILVER'),
    'MID-2': cast('Lucas Bergvall', 'MID', 'SILVER'),
    'ATK-0': cast('Anthony Elanga', 'ATK', 'SILVER'),
    'ATK-1': cast('', 'ATK', 'BRONZE'),
    'ATK-2': cast('', 'ATK', 'SILVER'),
  };
  const isak = cast('Alexander Isak', 'ATK', 'ELITE');
  const mitoma = cast('Kaoru Mitoma', 'MID', 'GOLD');
  const guehi = cast('Marc Guéhi', 'DEF', 'GOLD', HOT_CLUB);
  const foden = cast('Phil Foden', 'MID', 'GOLD', HOT_CLUB);
  // The squad a few turns later
  const later: Slots = {
    'DEF-0': cast('Virgil Van Dijk', 'DEF', 'ELITE'),
    'DEF-2': cast('Gabriel', 'DEF', 'ELITE'),
    'ATK-0': cast('Viktor Gyökeres', 'ATK', 'ELITE'),
    'ATK-2': cast('Antoine Semenyo', 'ATK', 'GOLD', HOT_CLUB),
  };
  const thrown = [cast('', 'MID', 'SILVER'), cast('', 'DEF', 'BRONZE'), cast('', 'ATK', 'SILVER'), cast('', 'GK', 'SILVER')];
  const mayaSeat = 2;
  const attemptId = 'practice-snatch';

  const steps: TutorialStep[] = [
    ...FORMATION_STEPS,
    { title: 'Your squad', text: 'Swap weak players for better ones to score more points.', target: '.sb-pitch-stage' },
    {
      title: 'How you win',
      text: `Reach ${TARGET_POINTS} points with ${TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle} Hot Teammates. The Hot Player is hidden for now.`,
      target: '.sb-auction-left > :nth-child(-n + 3)',
    },
    {
      title: 'Draw a card',
      text: 'It is your turn. Tap the ATT deck to draw an attacker.',
      target: '.sb-mystery-deck-card-slot:nth-child(4)',
      move: { type: 'SOCCER_DRAW', change: () => ({ drawn: isak, fromDiscard: false }) },
    },
    {
      title: 'An Elite player!',
      text: 'You drew Isak. Tap your Bronze attacker to swap 1 point for 7.',
      target: slotTarget('ATK-1'),
      also: '.sb-open-discard',
      move: {
        type: 'SOCCER_SWAP_SLOT',
        change: (s) => ({ discard: s.slots['ATK-1'], slots: put(s.slots, 'ATK-1', isak), drawn: null, activeSeat: 1, turn: s.turn + 1 }),
      },
    },
    {
      title: 'Rivals play',
      text: 'Each manager plays in turn. The card they throw goes to Open Discard.',
      target: '.sb-open-discard',
      also: '.sb-auction-participants-bar',
      rivals: [
        [1300, turnTo(2, { discard: thrown[0] })],
        [1300, turnTo(3, { discard: thrown[1] })],
        [1300, turnTo(ME, { discard: mitoma })],
      ],
    },
    {
      title: 'Take the discard',
      text: `Sam threw a Gold midfielder. Tap PICK CARD to take it.`,
      target: '.sb-open-discard-action',
      also: '.sb-open-discard',
      move: { type: 'SOCCER_TAKE_DISCARD', change: () => ({ drawn: mitoma, fromDiscard: true, discard: null }) },
    },
    {
      title: 'Swap it in',
      text: 'Tap this Silver midfielder. It gives you your 5th Gold or better card.',
      target: slotTarget('MID-2'),
      also: '.sb-open-discard',
      move: {
        type: 'SOCCER_SWAP_SLOT',
        change: (s) => ({
          discard: s.slots['MID-2'],
          slots: put(s.slots, 'MID-2', mitoma),
          drawn: null,
          fromDiscard: false,
          hotRevealed: true,
          activeSeat: 1,
          turn: s.turn + 1,
        }),
      },
    },
    {
      title: 'Hot Player found!',
      text: '5 Gold or better cards reveal the Hot Player and end your turn.',
      target: HOT_POP_BUTTON,
      also: '.sb-pop-wide',
      tap: true,
    },
    {
      title: 'Hot Teammates',
      text: `Players from ${hot.club} are Hot Teammates. You need 3. Having 4 adds 10 points, and 5 adds 20.`,
      target: '.sb-auction-left > :nth-child(n + 3)',
    },
    {
      title: 'Rivals play',
      text: 'Your turn comes back in a moment.',
      target: '.sb-auction-participants-bar',
      rivals: [
        [900, turnTo(2, { discard: thrown[2] })],
        [900, turnTo(3, { discard: thrown[3] })],
        [900, turnTo(ME)],
      ],
    },
    {
      title: 'Use Hot Rush',
      text: 'It is free, once a match. You get a random Hot Teammate.',
      target: '.sb-rush-btn',
      move: {
        type: 'HOT_RUSH_TRIGGER',
        change: () => ({
          rush: {
            eventId: 'practice-rush',
            eventNumber: 1,
            triggeredBySeat: ME,
            triggeredByName: NAMES[ME],
            startedAt: Date.now(),
            status: 'DEALT',
            myCard: guehi,
          },
        }),
      },
    },
    {
      title: 'Choose who leaves',
      text: 'Tap your Bronze defender.',
      target: '.sb-rush-swap li:nth-child(4)',
      also: '.sb-rush',
      move: {
        type: 'HOT_RUSH_ASSIGN_SLOT',
        change: (s) => ({ slots: put(s.slots, 'DEF-3', guehi), rush: s.rush && { ...s.rush, status: 'SIGNED' }, rushUsed: true }),
      },
    },
    { title: 'Your first Hot Teammate', text: 'Two more to go.', also: '.sb-rush', rivals: [[2000, () => ({ rush: null })]] },
    {
      title: 'Power cards',
      text: 'A card lights up by itself when your squad fits it, and adds its points.',
      target: '.sb-auction-power-scroll',
      onNext: (s) => ({ slots: { ...s.slots, ...later }, turn: s.turn + 12, discard: thrown[1] }),
    },
    {
      title: 'A few turns later',
      text: 'You kept swapping. You have the points, but only 2 Hot Teammates.',
      target: '.sb-auction-left > :nth-child(-n + 2)',
    },
    {
      title: 'Use Snatch',
      text: 'It takes a Hot Teammate from a rival. 2 lit bonus power cards unlock it, once a match.',
      target: '.abl-bar--snatch',
      tap: true,
    },
    {
      title: 'Choose a rival',
      text: 'You cannot see who has a Hot Teammate, so guess. Tap Maya.',
      target: '.abl-manager[aria-label="Maya"]',
      also: OVERLAY,
      tap: true,
    },
    {
      title: 'Go for it',
      text: 'If the rival has none, you miss and Snatch is used up.',
      target: '.abl-btn--red',
      also: OVERLAY,
      move: {
        type: 'MYSTERY_SNATCH_ATTEMPT',
        change: () => ({
          snatchPending: {
            attemptId,
            targetSeatIndex: mayaSeat,
            targetName: NAMES[mayaSeat],
            snatchedCard: foden,
            slotKeys: ['MID-0', 'MID-2'],
            msLeft: 60_000,
          },
        }),
      },
    },
    {
      title: 'Who leaves?',
      text: 'You give back a player from the same position, of equal or higher rank.',
      target: '.abl-btn--red.abl-btn--wide:not(:has(.lucide-crosshair))',
      also: OVERLAY,
      move: {
        type: 'MYSTERY_SNATCH_CONFIRM',
        change: (s) => ({
          slots: put(s.slots, 'MID-0', foden),
          snatchUsed: true,
          snatchPending: null,
          snatchResult: {
            attemptId,
            initiatorSeatIndex: ME,
            initiatorName: NAMES[ME],
            targetSeatIndex: mayaSeat,
            targetName: NAMES[mayaSeat],
            success: true,
            timestamp: Date.now(),
            snatchedCard: foden,
            givenCard: s.slots['MID-0'],
          },
        }),
      },
    },
    { title: 'Snatched!', text: 'That is your 3rd Hot Teammate. Tap CONTINUE.', target: '.abl-btn--gold', also: OVERLAY, tap: true },
    {
      title: 'Blow the whistle',
      text: 'You have the points and 3 Hot Teammates. The match ends only when you call it, and the winner gets +20.',
      target: '.sb-auction-right > :last-child button',
      move: { type: 'SOCCER_CALL_GAME_UP', change: () => ({}) },
    },
  ];

  return {
    start: { ...emptyState('mystery', hot), slots: start, discard: thrown[3] },
    steps,
  };
}

function createAuction(): { start: PracticeState; steps: TutorialStep[] } {
  const cast = createCasting();
  const hot = cast('Erling Haaland', 'ATK', 'ELITE', HOT_CLUB);
  const slots: Slots = {
    'GK-0': cast('David Raya', 'GK', 'ELITE'),
    'DEF-0': cast('Gabriel', 'DEF', 'ELITE'),
    'DEF-1': cast('Marc Guéhi', 'DEF', 'GOLD', HOT_CLUB),
    'DEF-2': cast('Joachim Andersen', 'DEF', 'SILVER'),
    'DEF-3': cast('', 'DEF', 'SILVER'),
    'MID-0': cast('Martin Ødegaard', 'MID', 'ELITE'),
    'MID-1': cast('Wataru Endo', 'MID', 'SILVER'),
    'MID-2': cast('Dejan Kulusevski', 'MID', 'GOLD'),
    'ATK-0': cast('Alexander Isak', 'ATK', 'ELITE'),
    'ATK-1': cast('', 'ATK', 'BRONZE'),
    'ATK-2': cast('Antoine Semenyo', 'ATK', 'GOLD', HOT_CLUB),
  };
  const wanted = cast('Abdukodir Khusanov', 'DEF', 'GOLD', HOT_CLUB);
  const saka = cast('Bukayo Saka', 'ATK', 'ELITE');
  const pricey = cast('Bruno Fernandes', 'MID', 'ELITE');
  const roulette = [cast('', 'MID', 'SILVER'), saka, cast('', 'GK', 'GOLD')];
  const market = [
    wanted,
    pricey,
    cast('Virgil Van Dijk', 'DEF', 'ELITE'),
    cast('Kaoru Mitoma', 'MID', 'GOLD'),
    cast('Viktor Gyökeres', 'ATK', 'ELITE'),
    cast('Alisson', 'GK', 'ELITE'),
    cast('', 'ATK', 'GOLD'),
    cast('', 'DEF', 'GOLD'),
    cast('', 'MID', 'GOLD'),
    cast('', 'DEF', 'SILVER'),
  ];
  const price = getPlayerMarketPrice(wanted);
  const myBid = price + 2 * AUCTION_BID_INCREMENT;
  const shortName = wanted.name.split(' ').slice(-1)[0];

  const openLot = (player: PlayerCard, bidder: number, bid: number, next: number): AuctionActiveLot => {
    const now = Date.now();
    return {
      lotId: `practice-${player.athleteId}`,
      lotNumber: 1,
      source: 'RANDOM_DECK',
      phase: 'BIDDING',
      player,
      nominatedBySeat: bidder,
      nominatedPosition: player.position,
      basePrice: bid,
      minIncrement: AUCTION_BID_INCREMENT,
      currentBid: bid,
      highestBidderSeat: bidder,
      highestBidderName: NAMES[bidder],
      excludedSeatIndex: null,
      excludedSeatName: null,
      eligibleSeatIndices: [0, 1, 2, 3],
      passedSeatIndices: [],
      activeBidderSeatIndex: next,
      bidTurnStartedAt: now,
      bidTurnExpiresAt: now + BID_CLOCK_MS,
      bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
      bidHistory: [{ seatIndex: bidder, displayName: NAMES[bidder], amount: bid, timestamp: now }],
      winnerSeatIndex: null,
      openedAt: now,
      lastBidAt: now,
    };
  };
  const bid =
    (seat: number, amount: number, next: number): Change =>
    (s) => ({
      lot: s.lot && {
        ...s.lot,
        currentBid: amount,
        highestBidderSeat: seat,
        highestBidderName: NAMES[seat],
        activeBidderSeatIndex: next,
        bidTurnStartedAt: Date.now(),
        bidTurnExpiresAt: Date.now() + BID_CLOCK_MS,
      },
    });
  const pass =
    (seat: number, next: number): Change =>
    (s) => ({
      lot: s.lot && { ...s.lot, passedSeatIndices: [...s.lot.passedSeatIndices, seat], activeBidderSeatIndex: next },
    });

  const steps: TutorialStep[] = [
    ...FORMATION_STEPS,
    {
      title: 'How you win',
      text: `Reach ${AUCTION_DEFAULT_CONFIG.winningPointsTarget} points with ${AUCTION_DEFAULT_CONFIG.minHotTeammates} Hot Teammates. Players from ${hot.club} count.`,
      target: '.sb-auction-left',
    },
    {
      title: 'Your coins',
      text: `You start with ${AUCTION_DEFAULT_CONFIG.startingCoins}. If you run out, you are out of the match.`,
      target: '.sb-auction-participants-bar',
    },
    { title: 'Pick a player', text: 'It is your turn. Tap the deck.', target: '.sb-auction-card-fit-pick', tap: true },
    {
      title: 'Choose who to bid on',
      text: `${shortName} plays for the Hot Player's club. Tap this card.`,
      target: `button[title^="Select ${wanted.name}"]`,
      tap: true,
    },
    {
      title: 'Start the bid',
      text: `Gold players start at ${price} coins. Direct Buy skips the bidding, but only once a match.`,
      target: '.sb-picker-footer button:last-child',
      also: '.sb-picker-footer',
      move: { type: 'AUCTION_NOMINATE_PLAYER', change: () => ({ lot: openLot(wanted, ME, price, 1) }) },
    },
    {
      title: 'Rivals answer',
      text: 'Each manager raises the bid or passes.',
      target: '.sb-auction-bidding-panel',
      rivals: [
        [1500, bid(1, price + AUCTION_BID_INCREMENT, 2)],
        [1200, pass(2, 3)],
        [1200, pass(3, ME)],
      ],
    },
    {
      title: 'Leo raised it',
      text: `Bid ${myBid} to take the lead. In a real match you have ${AUCTION_BID_TURN_SECONDS} seconds.`,
      target: '.sb-auction-bid-go',
      also: '.sb-auction-bidding-panel',
      move: { type: 'AUCTION_PLACE_BID', change: bid(ME, myBid, 1) },
    },
    {
      title: 'Will Leo go on?',
      text: 'The last manager still bidding wins the player.',
      target: '.sb-auction-bidding-panel',
      rivals: [
        [1500, pass(1, ME)],
        [
          700,
          (s) => ({
            coins: s.coins - myBid,
            lot: s.lot && { ...s.lot, phase: 'ASSIGN_SLOT', winnerSeatIndex: ME, activeBidderSeatIndex: null },
          }),
        ],
      ],
    },
    {
      title: 'You won!',
      text: 'Tap this Silver defender to swap.',
      target: slotTarget('DEF-3'),
      also: '.sb-auction-bidding-panel',
      move: {
        type: 'AUCTION_ASSIGN_WON_CARD',
        change: (s) => ({
          openDiscard: s.slots['DEF-3'],
          slots: put(s.slots, 'DEF-3', wanted),
          market: s.market.filter((c) => c !== wanted),
          lot: null,
          activeSeat: 1,
          turn: s.turn + 1,
        }),
      },
    },
    {
      title: 'Power cards',
      text: 'Your new squad lit one up. They add points by themselves.',
      target: '.sb-auction-power-scroll',
      onNext: turnTo(2),
    },
    {
      title: 'Maya picks a player',
      text: 'Managers can bid on any player, even one from Open Discard.',
      target: '.sb-auction-discard-panel, .sb-auction-bidding-panel',
      rivals: [
        [1600, () => ({ lot: openLot(pricey, 2, getPlayerMarketPrice(pricey), 3) })],
        [1300, bid(3, getPlayerMarketPrice(pricey) + 4 * AUCTION_BID_INCREMENT, ME)],
      ],
    },
    {
      title: 'Too expensive',
      text: 'You do not need this one. Tap PASS and keep your coins.',
      target: '.sb-auction-bid-pass',
      also: '.sb-auction-bidding-panel',
      move: { type: 'AUCTION_PASS_BID', change: pass(ME, 1) },
    },
    {
      title: 'Sam wins it',
      text: 'The others pass, so Sam pays. Your turn is next.',
      target: '.sb-auction-participants-bar',
      rivals: [
        [1000, pass(1, 2)],
        [1000, pass(2, 3)],
        [1200, (s) => ({ lot: null, market: s.market.filter((c) => c !== pricey), activeSeat: ME, turn: s.turn + 2 })],
      ],
    },
    {
      title: 'Transfer Roulette',
      text: `Pay ${AUCTION_TRANSFER_ROULETTE_COST} coins, once a match, to see 3 random players and sign one.`,
      target: '.abl-bar--roulette',
      move: {
        type: 'AUCTION_TRANSFER_ROULETTE_ACTIVATE',
        change: (s) => ({
          coins: s.coins - AUCTION_TRANSFER_ROULETTE_COST,
          rouletteUsed: true,
          roulette: { sessionId: 'practice-roulette', startedAt: Date.now(), options: roulette },
        }),
      },
    },
    { title: 'Take the best one', text: 'An Elite attacker. Tap the card.', target: '.abl-flip.is-open:nth-of-type(2)', also: OVERLAY, tap: true },
    {
      title: 'Sign the player',
      text: 'The new player replaces someone in the same position.',
      target: '.abl-btn--gold.abl-btn--wide',
      also: OVERLAY,
      move: {
        type: 'AUCTION_TRANSFER_ROULETTE_CONFIRM',
        change: (s) => ({ slots: put(s.slots, 'ATK-1', saka), roulette: null }),
      },
    },
    {
      title: 'Blow the whistle',
      text: 'You have the points and 3 Hot Teammates. Call it before a rival does. The winner gets +20.',
      target: '.sb-auction-right > :last-child button',
      move: { type: 'SOCCER_CALL_GAME_UP', change: () => ({}) },
    },
  ];

  return { start: { ...emptyState('auction', hot), slots, market }, steps };
}

function emptyState(mode: TutorialMode, hot: PlayerCard): PracticeState {
  return {
    mode,
    hot,
    slots: {},
    turn: 1,
    activeSeat: ME,
    drawn: null,
    fromDiscard: false,
    discard: null,
    hotRevealed: false,
    rushUsed: false,
    rush: null,
    snatchUsed: false,
    snatchPending: null,
    snatchResult: null,
    coins: AUCTION_DEFAULT_CONFIG.startingCoins,
    market: [],
    openDiscard: null,
    lot: null,
    rouletteUsed: false,
    roulette: null,
  };
}

export const createPractice = (mode: TutorialMode) => (mode === 'mystery' ? createMystery() : createAuction());

const DECK_COUNTS: Record<Position, number> = { GK: 32, DEF: 96, MID: 104, ATK: 71 };
const BONUS_POWERS_FOR_SNATCH = 2;
const STARTED_AT = Date.now();

/** The snapshot the real server would send for this moment of the practice match. */
export function toRoomSnapshot(s: PracticeState): MultiplayerRoomSnapshot {
  const now = Date.now();
  const mystery = s.mode === 'mystery';
  const modeId = mystery ? 'mode-mystery' : 'mode-auction';
  const score = scoreSquad(s);
  const points = score.baseSquadPoints + score.teammateBonusPoints + score.directBonusPoints;
  const teammates = score.metrics.specialTeammatesCount;
  const canWhistle =
    s.activeSeat === ME &&
    points >= TARGET_POINTS &&
    teammates >= TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle &&
    (!mystery || s.hotRevealed);
  const bonusIds = mystery
    ? getActiveSnatchBonusPowerIds(MYSTERY_MODE_DEF, LEAGUE, s.slots, FORMATION, s.hot, createInitialMatchPowerState())
    : [];
  const snatchReady = s.hotRevealed && !s.snatchUsed && bonusIds.length >= BONUS_POWERS_FOR_SNATCH;
  const powerBonusPts = score.directBonusPoints;

  const match: SoccerMatchSnapshot = {
    kind: 'soccer',
    league: LEAGUE,
    modeId,
    ruleIds: [modeId],
    turnNumber: s.turn,
    maxTurns: 999,
    koThreshold: 100,
    activeSeatIndex: s.activeSeat,
    phase: s.drawn ? 'SWAP_OR_THROW' : 'DRAW',
    finishReason: null,
    specialCard: !mystery || s.hotRevealed ? s.hot : null,
    myHotPlayerRevealed: !mystery || s.hotRevealed,
    myHotPlayerRevealedTurn: null,
    myHotPlayerRevealedAt: null,
    matchStartedAt: STARTED_AT,
    turnStartedAt: now,
    turnDurationSec: 60,
    serverNow: now,
    deckCounts: DECK_COUNTS,
    topDiscard: s.discard,
    discardCount: s.discard ? 1 : 0,
    mySeatIndex: ME,
    myFormationId: FORMATION.id,
    myPitchSlots: s.slots,
    myDrawnCard: s.drawn,
    pickedFromDiscardId: s.fromDiscard ? s.drawn?.variantId ?? null : null,
    myPowerState: createInitialMatchPowerState(),
    myPowerBonusPts: powerBonusPts,
    myScoreBreakdown: {
      basePoints: score.baseSquadPoints,
      teammateBonusPoints: score.teammateBonusPoints,
      completionBonus: 0,
      ruleAdjustment: 0,
      powerBonusPts,
      super7Bonus: 0,
      finishBonus: 0,
      defeatPenaltyPoints: 0,
      incompleteObjectivesPenaltyPoints: 0,
      nonCallerPenalty: 0,
      netScore: points,
    },
    myCanCallFinalWhistle: canWhistle,
    myKoEligible: false,
    mySquadVictoryEligible: canWhistle,
    myUsedTwentyPtsPower: false,
    myUsedLegendClubs: [],
    myRuleBreakActive: false,
    myUsedSavannahPower: false,
    myUsedRisingSunPower: false,
    myUsedEuroSupremacyPower: false,
    myUsedGlobalElevenPower: false,
    myUsedAmericanAlliancePower: false,
    unavailableAthleteIds: [],
    unavailableNames: [],
    callerSeat: null,
    winnerSeat: null,
    seatSummaries: NAMES.map((displayName, seatIndex) => ({
      seatIndex,
      displayName,
      isBot: seatIndex !== ME,
      isHost: seatIndex === ME,
      formationCode: FORMATION.code,
      cardCount: 11,
      liveScore: seatIndex === ME ? points : 0,
      powerBonusPts: seatIndex === ME ? powerBonusPts : 0,
      ruleBreakActive: false,
      usedLegendCount: 0,
      xpEligible: false,
      goldOrHigherCount: seatIndex === ME ? score.metrics.goldOrHigherCount : 3,
      hotPlayerRevealed: seatIndex === ME && s.hotRevealed,
      teammatesCount: seatIndex === ME ? teammates : 0,
    })),
    revealedSquads: null,
    hotRush: mystery
      ? {
          eventNumber: s.rush ? 1 : 0,
          usedBySeats: s.rushUsed ? [ME] : [],
          myUsed: s.rushUsed,
          canTrigger: s.hotRevealed && !s.rushUsed && !s.rush && s.activeSeat === ME,
          activeEvent: s.rush,
        }
      : null,
    snatch: mystery
      ? {
          requiredBonusPowers: BONUS_POWERS_FOR_SNATCH,
          activeBonusPowerCount: bonusIds.length,
          activeBonusPowerIds: bonusIds,
          myUsed: s.snatchUsed,
          usedBySeats: s.snatchUsed ? [ME] : [],
          buttonState: s.snatchUsed ? 'USED' : !s.hotRevealed ? 'LOCKED' : snatchReady ? 'READY' : 'PROGRESS',
          canActivate: snatchReady && s.activeSeat === ME && !s.snatchPending,
          myPending: s.snatchPending,
          myLastResult: s.snatchResult,
          latestResult: s.snatchResult,
        }
      : null,
    auctionState: mystery
      ? null
      : {
          config: AUCTION_DEFAULT_CONFIG,
          // The practice clock never runs down
          activeLot: s.lot && { ...s.lot, bidTurnStartedAt: now, bidTurnExpiresAt: now + BID_CLOCK_MS },
          deckCounts: DECK_COUNTS,
          nominatorSeatIndex: s.activeSeat,
          remainingDeckCount: Object.values(DECK_COUNTS).reduce((sum, n) => sum + n, 0),
          retiredCount: 0,
          marketPlayers: s.market.map((player) => ({ player, price: getPlayerMarketPrice(player) })),
          discardMarket: s.openDiscard
            ? [{ player: s.openDiscard, minPrice: getPlayerMarketPrice(s.openDiscard), discardedBySeat: ME, discardedAt: now }]
            : [],
          myCoins: s.coins,
          seatCoins: { [ME]: s.coins },
          purchasedThisTurn: false,
          purchaseHistory: [],
          ownedAthleteIdsCount: 44,
          eliminatedSeats: [],
          transferRoulette: {
            cost: AUCTION_TRANSFER_ROULETTE_COST,
            myUsed: s.rouletteUsed,
            canActivate: !s.rouletteUsed && !s.lot && s.activeSeat === ME,
            insufficientCoins: false,
            poolTooSmall: false,
            activeSession: s.roulette,
          },
        },
    logs: [],
  };

  return {
    code: 'LEARN',
    roomName: 'Practice match',
    status: 'PLAYING',
    matchNumber: 1,
    rosterLocked: false,
    rematchVotes: [],
    leaderboard: [],
    mySeatIndex: ME,
    myPlayerId: 'practice-manager',
    isHost: false,
    config: {
      sport: 'soccer',
      league: LEAGUE,
      soccerRuleIds: [modeId],
      nbaMode: 'REGULAR',
      maxPlayers: NAMES.length,
      fillWithBots: true,
    },
    seats: NAMES.map((displayName, seatIndex) => ({
      seatIndex,
      playerId: `practice-${seatIndex}`,
      displayName,
      isHost: seatIndex === ME,
      isBot: seatIndex !== ME,
      ready: true,
      connected: true,
      formationId: FORMATION.id,
    })),
    match,
    createdAt: STARTED_AT,
  };
}

const DONE_KEY = 'squadbreak_tutorial_done_v2';

export function loadDoneModes(): TutorialMode[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(DONE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((m): m is TutorialMode => m === 'mystery' || m === 'auction') : [];
  } catch {
    return [];
  }
}

export function saveDoneMode(mode: TutorialMode): TutorialMode[] {
  const next = Array.from(new Set([...loadDoneModes(), mode]));
  try {
    window.localStorage.setItem(DONE_KEY, JSON.stringify(next));
  } catch {
    // Private browsing: the tick is simply not remembered
  }
  return next;
}
