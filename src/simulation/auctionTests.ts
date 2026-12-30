import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { FORMATIONS, buildSingleLeagueMatchPool, getLeagueLegends, type PlayerCard } from '../data/gddData.ts';
import { AUCTION_MODE_DEF } from '../data/gameModesRegistry.ts';
import {
  getCardRarityKey,
  isLegendCard,
  isSpecialPlayerTeammate,
} from '../data/playerMetadata.ts';
import {
  AUCTION_BID_EXTENSION_SECONDS,
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
  assignAuctionRanks,
  compareAuctionRankings,
  getPlayerDirectPurchasePrice,
  getPlayerMarketPrice,
  mergeAuctionConfig,
  normalizeAuctionNominations,
} from '../config/auctionConfig.ts';
import {
  createInitialMatchPowerState,
  evaluateAllPowerCards,
  executeLegendaryTradePower,
  getMatchingLegendsForReplacement,
  shouldRestrictLegendsToSelectedLeagueForPower,
} from '../engine/powerCardEngine.ts';
import { extractSlotPositionFromKey, evaluateSquadMetrics } from '../engine/objectiveValidators.ts';
import { scoreSinglePlayerSquad } from '../engine/matchEngine.ts';
import {
  chooseAuctionBotBidDecision,
  chooseAuctionBotSlotForWonCard,
} from '../engine/auctionBotEngine.ts';
import { MultiplayerRoomManager } from '../server/multiplayerEngine.ts';
import type { SoccerMatchSnapshot } from '../types/multiplayer.ts';

const ROOMS_STORE_PATH = path.resolve(process.cwd(), '.data', 'multiplayer-rooms.json');

function getSoccerMatch(
  manager: MultiplayerRoomManager,
  code: string,
  seatIndex: number
): SoccerMatchSnapshot {
  const snap = manager.getSnapshotForSeat(code, seatIndex);
  assert.ok(snap && snap.match && snap.match.kind === 'soccer', `Expected soccer match for seat ${seatIndex}`);
  return snap.match;
}

function getAllSquadCards(slots: Record<string, PlayerCard | null>): PlayerCard[] {
  return Object.values(slots).filter((c): c is PlayerCard => Boolean(c));
}

function runAllAuctionTests() {
  const hadRoomsFile = fs.existsSync(ROOMS_STORE_PATH);
  const originalRoomsFile = hadRoomsFile ? fs.readFileSync(ROOMS_STORE_PATH, 'utf8') : null;

  try {
    console.log('--- Running Live Auction Mode & Nominations Suite ---');

    // -------------------------------------------------------------------------
    // TEST 1: Empty Starting Squad, Continuous 10s Live Lot, Simultaneous Bid,
    //         Direct Purchase (1/match), Rejected Legacy Actions
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'PlayerA',
        roomName: 'Live Auction Room',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;

      assert.ok(!('error' in mgr.joinRoom(code, { displayName: 'PlayerB' })));
      assert.ok(!('error' in mgr.joinRoom(code, { displayName: 'PlayerC' })));

      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'UPDATE_CONFIG',
          patch: { maxPlayers: 3, fillWithBots: false },
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      const m0 = getSoccerMatch(mgr, code, 0);
      assert.ok(m0.auctionState, 'Auction snapshot must exist');
      assert.equal(m0.auctionState.config.startingCoins, 1500, 'Default starting coins must be 1500');
      assert.equal(m0.auctionState.config.winningPointsTarget, 0, 'Auction Mode has no minimum score target');
      assert.equal(m0.auctionState.config.minHotTeammates, 3, 'Must require 3+ Hot teammates');
      assert.equal(m0.auctionState.config.missingTeammatesPenalty, 20, 'Penalty must be -20P');
      assert.equal(m0.auctionState.config.nominationsPerParticipant, 6, 'Default nominations per participant must be 6');
      assert.equal(m0.auctionState.myNominationsRemaining, 6);
      assert.equal(m0.auctionState.myCoins, 1500);
      assert.equal(m0.auctionState.myDirectPurchaseUsed, false);
      assert.ok(m0.specialCard, 'Hot Player must be revealed immediately');
      assert.equal(m0.myHotPlayerRevealed, true);

      // Every manager starts with an EMPTY 11-slot squad
      for (const sIdx of [0, 1, 2]) {
        const ms = getSoccerMatch(mgr, code, sIdx);
        assert.equal(
          getAllSquadCards(ms.myPitchSlots).length,
          0,
          `Seat ${sIdx} must start with an empty 11-player squad`
        );
      }

      const market = m0.auctionState.marketPlayers;
      assert.ok(market.length > 50, `Expected full player market, got ${market.length}`);
      assert.ok(
        market.every((item) => !isLegendCard(item.player)),
        'Legends must NEVER appear in the Auction Player Market'
      );

      // Live lot opens automatically on match start with 10s clock
      const lot1 = m0.auctionState.activeLot!;
      assert.ok(lot1, 'Live Auction must start immediately with Lot #1');
      assert.equal(lot1.phase, 'BIDDING');
      assert.equal(lot1.lotNumber, 1);
      assert.equal(lot1.bidTurnDurationSec, AUCTION_BID_TURN_SECONDS);
      assert.equal(lot1.highestBidderSeat, null);
      assert.deepEqual(lot1.eligibleSeatIndices, [0, 1, 2]);

      // Legacy sequential / turn / Final Whistle / direct-buy-old actions are disabled
      assert.ok(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_BUY_MARKET',
          athleteId: market[0].player.athleteId,
          slotKey: Object.keys(m0.myPitchSlots)[0],
        })
      );
      assert.ok(mgr.handleWsMessage(code, 0, { type: 'AUCTION_PASS_TURN' }));
      assert.ok(mgr.handleWsMessage(code, 0, { type: 'SOCCER_CALL_GAME_UP' }));
      const altFrm = FORMATIONS.find((f) => f.id !== m0.myFormationId)!;
      assert.ok(mgr.handleWsMessage(code, 0, { type: 'AUCTION_SET_FORMATION', formationId: altFrm.id }));

      // Simultaneous bidding: Seat 2 (out of old turn order!) bids first at basePrice, Seat 1 raises +25, Seat 0 & 2 pass -> Seat 1 wins!
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PLACE_BID', amount: lot1.basePrice }), null);
      const raiseAmt = lot1.basePrice + AUCTION_BID_INCREMENT;
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PLACE_BID', amount: raiseAmt }), null);
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'AUCTION_PASS_BID' }), null);
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PASS_BID' }), null);

      const m1AfterLot1 = getSoccerMatch(mgr, code, 1);
      assert.equal(m1AfterLot1.auctionState!.myCoins, 1500 - raiseAmt, 'Winner Seat 1 pays winning bid');
      assert.equal(getSoccerMatch(mgr, code, 2).auctionState!.myCoins, 1500, 'Non-winner keeps coins');

      // If multiple matching slots were empty, winner assigns won player to an empty slot -> Lot #2 opens
      if (m1AfterLot1.auctionState!.activeLot?.phase === 'ASSIGN_SLOT') {
        const compatSlot = Object.keys(m1AfterLot1.myPitchSlots).find(
          (k) =>
            extractSlotPositionFromKey(k) === lot1.player.position &&
            m1AfterLot1.myPitchSlots[k] === null
        )!;
        assert.equal(
          mgr.handleWsMessage(code, 1, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: compatSlot }),
          null
        );
      }

      const m1Slotted = getSoccerMatch(mgr, code, 1);
      assert.equal(getAllSquadCards(m1Slotted.myPitchSlots).length, 1);
      assert.ok(
        getAllSquadCards(m1Slotted.myPitchSlots).some((c) => c.athleteId === lot1.player.athleteId),
        'Won player must be placed in Seat 1 squad'
      );
      const lot2 = m1Slotted.auctionState!.activeLot!;
      assert.ok(lot2 && lot2.lotNumber === 2 && lot2.phase === 'BIDDING', 'Next lot opens immediately');

      // Direct Purchase: Seat 0 uses 1 Direct Purchase on a GOLD market player not currently on the block
      const goldTarget = m1Slotted.auctionState!.marketPlayers.find(
        (item) =>
          getCardRarityKey(item.player) === 'GOLD' &&
          item.player.athleteId !== lot2.player.athleteId &&
          getPlayerDirectPurchasePrice(item.player) !== null
      )!;
      assert.ok(goldTarget, 'Expected a GOLD player eligible for Direct Purchase');
      const dpPrice = getPlayerDirectPurchasePrice(goldTarget.player)!;
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_DIRECT_PURCHASE',
          athleteId: goldTarget.player.athleteId,
        }),
        null
      );

      const m0AfterDp = getSoccerMatch(mgr, code, 0);
      assert.equal(m0AfterDp.auctionState!.myDirectPurchaseUsed, true);
      assert.equal(m0AfterDp.auctionState!.myCoins, 1500 - dpPrice);
      assert.equal(getAllSquadCards(m0AfterDp.myPitchSlots).length, 1);
      assert.ok(
        getAllSquadCards(m0AfterDp.myPitchSlots).some(
          (c) => c.athleteId === goldTarget.player.athleteId
        )
      );

      // Cannot use Direct Purchase twice
      const secondDpTarget = m0AfterDp.auctionState!.marketPlayers.find(
        (item) => item.player.athleteId !== lot2.player.athleteId
      )!;
      const secondDpErr = mgr.handleWsMessage(code, 0, {
        type: 'AUCTION_DIRECT_PURCHASE',
        athleteId: secondDpTarget.player.athleteId,
      });
      assert.ok(secondDpErr && secondDpErr.toLowerCase().includes('already used'));

      console.log('✓ Test 1 passed: Empty squads, live 10s lot, simultaneous bids, Direct Purchase (1/match) & legacy guards');
    }

    // -------------------------------------------------------------------------
    // TEST 2: Nominations Per Participant (Custom Config + FIFO Queue + Cap)
    // -------------------------------------------------------------------------
    {
      assert.equal(normalizeAuctionNominations(undefined), 6);
      assert.equal(normalizeAuctionNominations(0), 1);
      assert.equal(normalizeAuctionNominations(50), 20);
      assert.equal(normalizeAuctionNominations(9), 9);

      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'NomHost',
        roomName: 'Nomination Queue Room',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;
      assert.ok(!('error' in mgr.joinRoom(code, { displayName: 'NomGuest' })));
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'UPDATE_CONFIG',
          patch: { maxPlayers: 2, fillWithBots: false, auctionNominations: 2 },
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      const m0 = getSoccerMatch(mgr, code, 0);
      assert.equal(m0.auctionState!.config.nominationsPerParticipant, 2);
      assert.equal(m0.auctionState!.myNominationsRemaining, 2);
      assert.ok(m0.auctionState!.activeLot, 'Lot 1 should be live');

      const candidates = m0.auctionState!.marketPlayers.filter(
        (m) => m.player.athleteId !== m0.auctionState!.activeLot!.player.athleteId
      );
      const nomA = candidates[0];
      const nomB = candidates[1];
      const nomC = candidates[2];
      const nomD = candidates[3];

      // Seat 0 nominates A while Lot 1 is live -> enters FIFO queue, remaining becomes 1
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: nomA.player.athleteId,
        }),
        null
      );
      // Seat 1 nominates B -> queued behind A
      assert.equal(
        mgr.handleWsMessage(code, 1, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: nomB.player.athleteId,
        }),
        null
      );
      // Duplicate nomination in queue is rejected
      assert.ok(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: nomB.player.athleteId,
        })
      );
      // Seat 0 uses 2nd (final) nomination C -> remaining becomes 0
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: nomC.player.athleteId,
        }),
        null
      );

      const m0AfterNoms = getSoccerMatch(mgr, code, 0);
      assert.equal(m0AfterNoms.auctionState!.myNominationsRemaining, 0);
      assert.deepEqual(
        m0AfterNoms.auctionState!.nominationQueue?.map((q) => q.athleteId),
        [nomA.player.athleteId, nomB.player.athleteId, nomC.player.athleteId]
      );

      // Seat 0 trying a 3rd nomination must be blocked by cap
      const capErr = mgr.handleWsMessage(code, 0, {
        type: 'AUCTION_NOMINATE_PLAYER',
        athleteId: nomD.player.athleteId,
      });
      assert.ok(capErr && capErr.includes('used all 2 nominations'), `Expected cap error, got: ${capErr}`);

      // Pass through active Lot #1 -> next live lots must follow FIFO: A -> B -> C!
      const passCurrentLot = () => {
        assert.equal(mgr.handleWsMessage(code, 0, { type: 'AUCTION_PASS_BID' }), null);
        const snap = getSoccerMatch(mgr, code, 1);
        if (snap.auctionState?.activeLot?.phase === 'BIDDING' && !snap.auctionState.activeLot.passedSeatIndices.includes(1)) {
          assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PASS_BID' }), null);
        }
      };

      passCurrentLot();
      assert.equal(getSoccerMatch(mgr, code, 0).auctionState!.activeLot!.player.athleteId, nomA.player.athleteId);
      passCurrentLot();
      assert.equal(getSoccerMatch(mgr, code, 0).auctionState!.activeLot!.player.athleteId, nomB.player.athleteId);
      passCurrentLot();
      assert.equal(getSoccerMatch(mgr, code, 0).auctionState!.activeLot!.player.athleteId, nomC.player.athleteId);

      console.log('✓ Test 2 passed: Nominations per participant setting, FIFO queue & strict per-seat cap verified');
    }

    // -------------------------------------------------------------------------
    // TEST 3: 5-Second Last-Second Bid Extension
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'ExtHost',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;
      assert.ok(!('error' in mgr.joinRoom(code, { displayName: 'ExtGuest' })));
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'UPDATE_CONFIG',
          patch: { maxPlayers: 2, fillWithBots: false },
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      const liveMatch = mgr['rooms'].get(code)!.match;
      assert.ok(liveMatch && liveMatch.kind === 'soccer' && liveMatch.auctionData?.activeLot);
      const lot = liveMatch.auctionData.activeLot;
      // Simulate clock at 2s left (inside <= 5s extension window)
      lot.bidTurnExpiresAt = Date.now() + 2000;
      const bidBefore = Date.now();
      assert.equal(
        mgr.handleWsMessage(code, 0, { type: 'AUCTION_PLACE_BID', amount: lot.basePrice }),
        null
      );
      assert.equal(lot.bidExtended, true, 'Last-second bid must trigger 5s extension');
      assert.equal(lot.bidTurnDurationSec, AUCTION_BID_EXTENSION_SECONDS);
      assert.ok(
        lot.bidTurnExpiresAt >= bidBefore + (AUCTION_BID_EXTENSION_SECONDS - 1) * 1000,
        'Bid timer should reset to 5 seconds'
      );

      console.log('✓ Test 3 passed: 5-second last-second bid extension verified');
    }

    // -------------------------------------------------------------------------
    // TEST 4: Auction Scoring (-20P Penalty < 3 Hot Teammates), Ranking & Tiebreakers
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'ScoreTester',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;
      mgr.handleWsMessage(code, 0, {
        type: 'UPDATE_CONFIG',
        patch: { maxPlayers: 2, fillWithBots: true },
      });
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      const m0 = getSoccerMatch(mgr, code, 0);
      const hotCard = m0.specialCard!;
      const frm = FORMATIONS.find((f) => f.id === m0.myFormationId)!;
      const allPool = buildSingleLeagueMatchPool('Premier League', true);
      const teammates = allPool
        .filter((c) => isSpecialPlayerTeammate(c, hotCard))
        .sort((a, b) => b.fifaRating - a.fifaRating);
      const bronzes = allPool.filter(
        (c) => getCardRarityKey(c) === 'BRONZE' && !isSpecialPlayerTeammate(c, hotCard)
      );

      const buildXI = (desiredTeammateCount: number): Record<string, PlayerCard | null> => {
        const slots: Record<string, PlayerCard | null> = {};
        const usedIds = new Set<string>([hotCard.athleteId]);
        let tmPlaced = 0;
        for (const slotKey of Object.keys(m0.myPitchSlots)) {
          const pos = extractSlotPositionFromKey(slotKey)!;
          let picked: PlayerCard | undefined;
          if (tmPlaced < desiredTeammateCount) {
            picked = teammates.find((c) => c.position === pos && !usedIds.has(c.athleteId));
            if (picked) tmPlaced++;
          }
          if (!picked) {
            picked =
              bronzes.find((c) => c.position === pos && !usedIds.has(c.athleteId)) ??
              allPool.find(
                (c) =>
                  c.position === pos &&
                  !usedIds.has(c.athleteId) &&
                  !isSpecialPlayerTeammate(c, hotCard)
              );
          }
          assert.ok(picked, `Could not fill synthetic ${pos} slot`);
          slots[slotKey] = picked;
          usedIds.add(picked.athleteId);
        }
        return slots;
      };

      const xi2 = buildXI(2);
      const score2 = scoreSinglePlayerSquad({
        pitchSlots: xi2,
        formation: frm,
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: hotCard,
        powerState: createInitialMatchPowerState(),
        isCaller: false,
        finishType: 'EMPTY_DECK',
        hotPlayerUnlocked: true,
      });
      assert.equal(score2.canCallFinalWhistle, false, 'Auction Mode has no Final Whistle');
      assert.equal(
        score2.totalMatchPoints,
        score2.baseSquadPoints + score2.directBonusPoints - 20,
        'Fewer than 3 Hot teammates in Auction Mode must incur -20P penalty'
      );

      const xi3 = buildXI(3);
      const score3 = scoreSinglePlayerSquad({
        pitchSlots: xi3,
        formation: frm,
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: hotCard,
        powerState: createInitialMatchPowerState(),
        isCaller: false,
        finishType: null,
        hotPlayerUnlocked: true,
      });
      assert.equal(score3.totalMatchPoints, score3.baseSquadPoints + score3.directBonusPoints);

      // Tiebreaker check: Score -> Hot teammates -> Remaining coins -> Shared rank
      const rows = [
        { id: 'coinsTieA', finalScore: 70, hotTeammates: 4, remainingCoins: 200 },
        { id: 'coinsTieB', finalScore: 70, hotTeammates: 4, remainingCoins: 200 },
        { id: 'coinsLower', finalScore: 70, hotTeammates: 4, remainingCoins: 100 },
        { id: 'tmLower', finalScore: 70, hotTeammates: 3, remainingCoins: 900 },
        { id: 'scoreLower', finalScore: 68, hotTeammates: 6, remainingCoins: 900 },
      ].sort(compareAuctionRankings);
      assert.deepEqual(
        rows.map((r) => r.id),
        ['coinsTieA', 'coinsTieB', 'coinsLower', 'tmLower', 'scoreLower']
      );
      assert.deepEqual(assignAuctionRanks(rows), [1, 1, 3, 4, 5], 'Shared ranking when all 3 match');

      console.log('✓ Test 4 passed: Auction -20P penalty & score/teammate/coins/shared tiebreakers verified');
    }

    // -------------------------------------------------------------------------
    // TEST 5: Legend Trade Restriction + Full 11-Player Lock Completion
    // -------------------------------------------------------------------------
    {
      const allTradePowers = ['LEGEND_TRADE', 'COUNTRYMEN'] as const;
      for (const powerId of allTradePowers) {
        assert.equal(
          shouldRestrictLegendsToSelectedLeagueForPower(AUCTION_MODE_DEF, 'Premier League', powerId),
          true
        );
        assert.equal(
          shouldRestrictLegendsToSelectedLeagueForPower(AUCTION_MODE_DEF, 'Champions League', powerId),
          false
        );
      }

      const premLegendIds = new Set(getLeagueLegends('Premier League').map((l) => l.athleteId));
      const premPool = buildSingleLeagueMatchPool('Premier League', false);
      const sample = premPool.find((c) => !isLegendCard(c))!;
      const candidates = getMatchingLegendsForReplacement(
        'LEGEND_TRADE',
        sample.club,
        sample,
        'Premier League',
        [],
        { restrictToSelectedLeague: true }
      );
      for (const legend of candidates) {
        assert.ok(premLegendIds.has(legend.athleteId));
      }

      // Play a complete 2-manager auction until both 11-player squads are full & locked
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'FinA',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;
      assert.ok(!('error' in mgr.joinRoom(code, { displayName: 'FinB' })));
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'UPDATE_CONFIG',
          patch: { maxPlayers: 2, fillWithBots: false, auctionBudget: 5000 },
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      let guard = 0;
      while (mgr.getSnapshotForSeat(code, 0)!.status === 'PLAYING' && guard < 200) {
        guard++;
        const s0 = getSoccerMatch(mgr, code, 0);
        const s1 = getSoccerMatch(mgr, code, 1);
        const lot = s0.auctionState?.activeLot;
        if (!lot) break;
        if (lot.phase === 'ASSIGN_SLOT') {
          const w = lot.winnerSeatIndex!;
          const ws = w === 0 ? s0 : s1;
          const emptySlot = Object.keys(ws.myPitchSlots).find(
            (k) => extractSlotPositionFromKey(k) === lot.player.position && ws.myPitchSlots[k] === null
          )!;
          assert.equal(mgr.handleWsMessage(code, w, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: emptySlot }), null);
          continue;
        }
        // Seat with fewer filled players and a matching empty slot wins at basePrice; other passes
        const buyer = lot.eligibleSeatIndices.find((idx) => {
          const ws = idx === 0 ? s0 : s1;
          return (
            getAllSquadCards(ws.myPitchSlots).length < 11 &&
            Object.keys(ws.myPitchSlots).some(
              (k) => extractSlotPositionFromKey(k) === lot.player.position && ws.myPitchSlots[k] === null
            )
          );
        });
        if (buyer === undefined) {
          for (const idx of [0, 1]) {
            if (!lot.passedSeatIndices.includes(idx) && lot.highestBidderSeat !== idx) {
              mgr.handleWsMessage(code, idx, { type: 'AUCTION_PASS_BID' });
            }
          }
        } else {
          if (lot.highestBidderSeat !== buyer) {
            const bidAmt = lot.highestBidderSeat === null ? lot.basePrice : lot.currentBid + lot.minIncrement;
            assert.equal(mgr.handleWsMessage(code, buyer, { type: 'AUCTION_PLACE_BID', amount: bidAmt }), null);
          }
          const other = buyer === 0 ? 1 : 0;
          const snapAfter = getSoccerMatch(mgr, code, other);
          if (
            snapAfter.auctionState?.activeLot?.lotId === lot.lotId &&
            snapAfter.auctionState.activeLot.phase === 'BIDDING' &&
            snapAfter.auctionState.activeLot.highestBidderSeat === buyer
          ) {
            mgr.handleWsMessage(code, other, { type: 'AUCTION_PASS_BID' });
          }
        }
      }

      const endSnap = mgr.getSnapshotForSeat(code, 0)!;
      assert.equal(endSnap.status, 'ENDED', 'Match must end automatically once both 11-player squads lock');
      assert.equal(getAllSquadCards(getSoccerMatch(mgr, code, 0).myPitchSlots).length, 11);
      assert.equal(getAllSquadCards(getSoccerMatch(mgr, code, 1).myPitchSlots).length, 11);

      console.log('✓ Test 5 passed: Legend Trade restrictions & full 11-player squad completion verified');
    }

    // -------------------------------------------------------------------------
    // TEST 6: Auction Bot Bid Decision & Empty-Slot Selection
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'BotHost',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;
      mgr.handleWsMessage(code, 0, {
        type: 'UPDATE_CONFIG',
        patch: { maxPlayers: 2, fillWithBots: true },
      });
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      const m0 = getSoccerMatch(mgr, code, 0);
      const frm = FORMATIONS.find((f) => f.id === m0.myFormationId)!;
      const cfg = mergeAuctionConfig(AUCTION_DEFAULT_CONFIG);
      const pool = buildSingleLeagueMatchPool('Premier League', false);
      const hotTeammate = pool.find((c) => isSpecialPlayerTeammate(c, m0.specialCard))!;
      const basePrice = getPlayerMarketPrice(hotTeammate, cfg);
      const now = Date.now();

      const bidDec = chooseAuctionBotBidDecision({
        botName: 'SimBot',
        botSeatIndex: 1,
        botFormation: frm,
        botPitchSlots: m0.myPitchSlots,
        botPowerState: createInitialMatchPowerState(),
        botCoins: 1500,
        activeLot: {
          lotId: 'test-bot-lot',
          lotNumber: 1,
          source: 'RANDOM_DECK',
          phase: 'BIDDING',
          player: hotTeammate,
          basePrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: 0,
          highestBidderSeat: null,
          highestBidderName: null,
          excludedSeatIndex: null,
          excludedSeatName: null,
          eligibleSeatIndices: [0, 1],
          passedSeatIndices: [],
          activeBidderSeatIndex: 1,
          bidTurnStartedAt: now,
          bidTurnExpiresAt: now + 10000,
          bidTurnDurationSec: AUCTION_BID_TURN_SECONDS,
          bidHistory: [],
          winnerSeatIndex: null,
          openedAt: now,
          lastBidAt: now,
        },
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: m0.specialCard,
        auctionConfig: cfg,
        unavailablePool: { athleteIds: new Set(), normalizedNames: new Set() },
        turnNumber: 1,
      });
      assert.equal(bidDec.kind, 'PLACE_BID', 'Bot should bid on an affordable Hot Teammate for an empty slot');

      const chosenSlot = chooseAuctionBotSlotForWonCard({
        player: hotTeammate,
        botFormation: frm,
        botPitchSlots: m0.myPitchSlots,
        botPowerState: createInitialMatchPowerState(),
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: m0.specialCard,
      });
      assert.ok(chosenSlot && extractSlotPositionFromKey(chosenSlot) === hotTeammate.position);

      console.log('✓ Test 6 passed: Bot bid decision and empty-slot selection verified');
    }

    console.log('ALL LIVE AUCTION & NOMINATION TESTS PASSED!');
  } finally {
    if (hadRoomsFile && originalRoomsFile !== null) {
      fs.writeFileSync(ROOMS_STORE_PATH, originalRoomsFile, 'utf8');
    } else if (fs.existsSync(ROOMS_STORE_PATH)) {
      fs.unlinkSync(ROOMS_STORE_PATH);
    }
  }
}

runAllAuctionTests();
process.exit(0);
