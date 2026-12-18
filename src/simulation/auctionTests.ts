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
  AUCTION_BID_INCREMENT,
  AUCTION_BID_TURN_SECONDS,
  AUCTION_DEFAULT_CONFIG,
  getPlayerMarketPrice,
  getPlayerMinDiscardPrice,
  mergeAuctionConfig,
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
  chooseAuctionBotRegularTurnAction,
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
    console.log('--- Running Real-Time Discard Bidding & Sequential Turn Auction Suite ---');

    // -------------------------------------------------------------------------
    // TEST 1 & 2: Direct Market Buy -> Immediate Discard Bidding -> Multi-Bidder
    // Raise Battle -> Winner Replaces XI -> Chained Discard Bid -> Unanimous
    // Pass moves to Shared Open Discard -> Sequential Turn Rotation Preserved
    // (A -> B -> C -> A) -> Shared Open Discard Buy -> End Turn without Buying
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'PlayerA',
        roomName: 'Discard Bidding Room',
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
      assert.equal(m0.auctionState.config.winningPointsTarget, 85, 'Winning points target must be 85');
      assert.equal(m0.auctionState.config.rarityPrices.BRONZE, 25);
      assert.equal(m0.auctionState.config.rarityPrices.SILVER, 50);
      assert.equal(m0.auctionState.config.rarityPrices.GOLD, 100);
      assert.equal(m0.auctionState.config.rarityPrices.ELITE, 200);
      assert.equal(m0.auctionState.config.rarityPrices.LEGEND, 0, 'Legends must be trade-only');
      assert.equal(m0.auctionState.myCoins, 1500);
      assert.ok(m0.specialCard, 'Hot Player must be revealed immediately');
      assert.equal(m0.myHotPlayerRevealed, true);

      const startScores = m0.seatSummaries.map((s) => s.liveScore);
      const spread = Math.max(...startScores) - Math.min(...startScores);
      assert.ok(spread <= 14, `Starting XI spread must be balanced, got ${JSON.stringify(startScores)}`);

      const market = m0.auctionState.marketPlayers;
      assert.ok(market.length > 50, `Expected full player market, got ${market.length}`);
      assert.ok(
        market.every((item) => !isLegendCard(item.player)),
        'Legends must NEVER appear in the Auction Player Market'
      );

      // Regular turn begins on Seat 0 (PlayerA), no active discard bid
      assert.equal(m0.auctionState.activeLot, null);
      assert.equal(m0.auctionState.nominatorSeatIndex, 0);

      // Pick a non-Legend MID from Player Market & a compatible MID slot in A's XI
      const targetMarketMid = market.find((item) => item.player.position === 'MID')!;
      assert.ok(targetMarketMid);
      const aMidSlot = Object.keys(m0.myPitchSlots).find(
        (k) => extractSlotPositionFromKey(k) === 'MID'
      )!;
      const aWrongSlot = Object.keys(m0.myPitchSlots).find(
        (k) => extractSlotPositionFromKey(k) !== 'MID'
      )!;
      const discardedByA = m0.myPitchSlots[aMidSlot]!;
      assert.ok(discardedByA);

      // Direct purchases MUST be disabled in Auction Mode
      const directBuyErr = mgr.handleWsMessage(code, 0, {
        type: 'AUCTION_BUY_MARKET',
        athleteId: targetMarketMid.player.athleteId,
        slotKey: aMidSlot,
      });
      assert.ok(
        directBuyErr && directBuyErr.toLowerCase().includes('disabled'),
        `Expected direct buy to be disabled, got: ${directBuyErr}`
      );

      // Wrong-turn guard: Seat 1 (B) trying to nominate during A's regular turn -> REJECTED
      const wrongTurnErr = mgr.handleWsMessage(code, 1, {
        type: 'AUCTION_NOMINATE_PLAYER',
        athleteId: targetMarketMid.player.athleteId,
      });
      assert.ok(wrongTurnErr && wrongTurnErr.includes('Wait for'), `Expected turn guard, got: ${wrongTurnErr}`);

      // Player A brings up targetMarketMid for bidding -> bid immediately starts at min price with A leading!
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: targetMarketMid.player.athleteId,
        }),
        null
      );

      const nomLot = getSoccerMatch(mgr, code, 0).auctionState!.activeLot!;
      assert.ok(nomLot, 'Nominated player must open immediately in Bidding Section');
      assert.equal(nomLot.phase, 'BIDDING');
      assert.equal(nomLot.player.athleteId, targetMarketMid.player.athleteId);
      assert.equal(nomLot.basePrice, targetMarketMid.price);
      assert.equal(nomLot.currentBid, targetMarketMid.price);
      assert.equal(nomLot.highestBidderSeat, 0);
      assert.equal(nomLot.nominatedBySeat, 0);
      assert.equal(nomLot.excludedSeatIndex, null);
      assert.deepEqual(nomLot.eligibleSeatIndices, [0, 1, 2]);
      assert.equal(nomLot.activeBidderSeatIndex, 1, 'First rival to raise/pass clockwise must be B');

      // Out-of-turn guard: C attempting to raise during B's turn -> REJECTED
      const outOfTurnNomErr = mgr.handleWsMessage(code, 2, {
        type: 'AUCTION_PLACE_BID',
        amount: nomLot.currentBid + AUCTION_BID_INCREMENT,
      });
      assert.ok(outOfTurnNomErr && outOfTurnNomErr.includes('Wait for'));

      // B & C both PASS -> Player A wins their nominated player at exact minimum opening bid!
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PASS_BID' }), null);
      assert.equal(getSoccerMatch(mgr, code, 2).auctionState!.activeLot!.activeBidderSeatIndex, 2);
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PASS_BID' }), null);

      const m0WonNom = getSoccerMatch(mgr, code, 0);
      assert.equal(m0WonNom.auctionState!.myCoins, 1500 - targetMarketMid.price);
      assert.equal(m0WonNom.auctionState!.activeLot?.phase, 'ASSIGN_SLOT');
      assert.equal(m0WonNom.auctionState!.activeLot?.winnerSeatIndex, 0);

      // Wrong-position guard when slotting won card: MID into non-MID slot -> REJECTED
      const wrongPosErr = mgr.handleWsMessage(code, 0, {
        type: 'AUCTION_ASSIGN_WON_CARD',
        slotKey: aWrongSlot,
      });
      assert.ok(wrongPosErr && wrongPosErr.includes('cannot replace'), `Expected position guard, got: ${wrongPosErr}`);

      // Player A slots targetMarketMid into aMidSlot -> displaced card immediately opens Discard Bidding for B & C!
      assert.equal(
        mgr.handleWsMessage(code, 0, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: aMidSlot }),
        null
      );

      const m0AfterBuy = getSoccerMatch(mgr, code, 0);
      assert.equal(m0AfterBuy.myPitchSlots[aMidSlot]?.athleteId, targetMarketMid.player.athleteId);

      // Displaced card discardedByA MUST IMMEDIATELY trigger Discard Bidding for B & C ONLY!
      const lot1 = m0AfterBuy.auctionState!.activeLot!;
      assert.ok(lot1, 'Discarded player must immediately open for Discard Bidding');
      assert.equal(lot1.source, 'OPEN_DISCARD');
      assert.equal(lot1.phase, 'BIDDING');
      assert.equal(lot1.player.athleteId, discardedByA.athleteId);
      assert.equal(lot1.basePrice, getPlayerMinDiscardPrice(discardedByA, m0AfterBuy.auctionState!.config));
      assert.equal(lot1.highestBidderSeat, null, 'Discard bid must start with zero bids');
      assert.equal(lot1.excludedSeatIndex, 0, 'Player A (discarder) must be excluded');
      assert.deepEqual(lot1.eligibleSeatIndices, [1, 2], 'Only B & C may bid on A’s discard');
      assert.equal(lot1.activeBidderSeatIndex, 1, 'First eligible bidder clockwise must be B');

      // Discarder A attempting to bid -> REJECTED
      const selfBidErr = mgr.handleWsMessage(code, 0, {
        type: 'AUCTION_PLACE_BID',
        amount: lot1.basePrice,
      });
      assert.ok(selfBidErr && selfBidErr.toLowerCase().includes('only opponents'));

      // Out-of-turn guard: C attempting to bid during B's turn -> REJECTED
      const outOfTurnErr = mgr.handleWsMessage(code, 2, {
        type: 'AUCTION_PLACE_BID',
        amount: lot1.basePrice,
      });
      assert.ok(outOfTurnErr && outOfTurnErr.includes('Wait for'));

      console.log('✓ Test 1 passed: Pure nomination bidding (no direct buy), coin deduction, immediate opponents-only Discard Bidding & guards');

      // TEST 2: Multi-bidder raise battle (B bids min -> C raises +25 -> B passes -> C wins)
      // Deduct coins ONLY from winner C (B keeps 1,500C!)
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PLACE_BID', amount: lot1.basePrice }), null);
      assert.equal(getSoccerMatch(mgr, code, 2).auctionState!.activeLot!.activeBidderSeatIndex, 2);

      const cRaise = lot1.basePrice + AUCTION_BID_INCREMENT;
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PLACE_BID', amount: cRaise }), null);
      assert.equal(getSoccerMatch(mgr, code, 1).auctionState!.activeLot!.activeBidderSeatIndex, 1);

      // B passes -> cannot rejoin, C wins immediately!
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PASS_BID' }), null);

      const m1AfterPass = getSoccerMatch(mgr, code, 1);
      const m2AfterWin = getSoccerMatch(mgr, code, 2);
      assert.equal(m1AfterPass.auctionState!.myCoins, 1500, 'Losing bidder B must NOT lose coins');
      assert.equal(m2AfterWin.auctionState!.myCoins, 1500 - cRaise, 'Winning bidder C must pay winning bid');
      assert.equal(m2AfterWin.auctionState!.activeLot?.phase, 'ASSIGN_SLOT');
      assert.equal(m2AfterWin.auctionState!.activeLot?.winnerSeatIndex, 2);

      // C slots won card -> C's displaced card immediately opens chained Discard Bidding for A & B ONLY!
      const cCompatSlot = Object.keys(m2AfterWin.myPitchSlots).find(
        (k) => extractSlotPositionFromKey(k) === discardedByA.position
      )!;
      const discardedByC = m2AfterWin.myPitchSlots[cCompatSlot]!;
      assert.equal(
        mgr.handleWsMessage(code, 2, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: cCompatSlot }),
        null
      );

      const lot2 = getSoccerMatch(mgr, code, 0).auctionState!.activeLot!;
      assert.ok(lot2, 'C’s displaced card must immediately open chained Discard Bidding');
      assert.equal(lot2.source, 'OPEN_DISCARD');
      assert.equal(lot2.player.athleteId, discardedByC.athleteId);
      assert.equal(lot2.excludedSeatIndex, 2);
      assert.deepEqual(lot2.eligibleSeatIndices, [0, 1]);
      assert.equal(lot2.activeBidderSeatIndex, 0);

      // Both A & B PASS on C's discarded card -> moves into SHARED OPEN DISCARD at min price!
      // AND regular turn resumes sequentially at Player B (Seat 1)!
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'AUCTION_PASS_BID' }), null);
      assert.equal(getSoccerMatch(mgr, code, 1).auctionState!.activeLot!.activeBidderSeatIndex, 1);
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PASS_BID' }), null);

      const mAfterAllPass = getSoccerMatch(mgr, code, 1);
      assert.equal(mAfterAllPass.auctionState!.activeLot, null, 'Bidding must close immediately after all pass');
      assert.equal(
        mAfterAllPass.auctionState!.nominatorSeatIndex,
        1,
        'Regular turn MUST rotate sequentially to Player B (Seat 1) after A’s turn + discard chain'
      );
      const sharedListing = mAfterAllPass.auctionState!.discardMarket.find(
        (d) => d.player.athleteId === discardedByC.athleteId
      );
      assert.ok(sharedListing, 'Unanimously passed discard must move to Shared Open Discard market');
      assert.equal(
        sharedListing.minPrice,
        getPlayerMinDiscardPrice(discardedByC, mAfterAllPass.auctionState!.config)
      );

      // Player B brings up discardedByC from Shared Open Discard for bidding (`AUCTION_NOMINATE_PLAYER`)!
      const bCompatSlot = Object.keys(mAfterAllPass.myPitchSlots).find(
        (k) => extractSlotPositionFromKey(k) === discardedByC.position
      )!;
      const discardedByB = mAfterAllPass.myPitchSlots[bCompatSlot]!;
      assert.equal(
        mgr.handleWsMessage(code, 1, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: discardedByC.athleteId,
        }),
        null
      );
      assert.ok(
        !getSoccerMatch(mgr, code, 1).auctionState!.discardMarket.some(
          (d) => d.player.athleteId === discardedByC.athleteId
        ),
        'Nominated player must be removed atomically from Shared Open Discard'
      );

      // C & A pass -> B wins discardedByC at exact minPrice & slots into bCompatSlot!
      let bNomSnap = getSoccerMatch(mgr, code, 1);
      while (bNomSnap.auctionState?.activeLot?.phase === 'BIDDING') {
        assert.equal(
          mgr.handleWsMessage(code, bNomSnap.auctionState.activeLot.activeBidderSeatIndex!, {
            type: 'AUCTION_PASS_BID',
          }),
          null
        );
        bNomSnap = getSoccerMatch(mgr, code, 1);
      }
      assert.equal(bNomSnap.auctionState!.myCoins, 1500 - sharedListing.minPrice);
      assert.equal(
        mgr.handleWsMessage(code, 1, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: bCompatSlot }),
        null
      );

      // B's displaced card triggers Discard Bidding for C & A; both pass -> enters Shared Open Discard -> Turn moves to C (Seat 2)!
      const lot3 = getSoccerMatch(mgr, code, 1).auctionState!.activeLot!;
      assert.ok(lot3 && lot3.player.athleteId === discardedByB.athleteId);
      assert.equal(lot3.excludedSeatIndex, 1);
      assert.equal(mgr.handleWsMessage(code, lot3.activeBidderSeatIndex!, { type: 'AUCTION_PASS_BID' }), null);
      const lot3Next = getSoccerMatch(mgr, code, 0).auctionState!.activeLot!;
      assert.equal(mgr.handleWsMessage(code, lot3Next.activeBidderSeatIndex!, { type: 'AUCTION_PASS_BID' }), null);

      const mTurnC = getSoccerMatch(mgr, code, 2);
      assert.equal(mTurnC.auctionState!.activeLot, null);
      assert.equal(mTurnC.auctionState!.nominatorSeatIndex, 2, 'Regular turn must advance sequentially to Player C');
      assert.ok(
        mTurnC.auctionState!.discardMarket.some((d) => d.player.athleteId === discardedByB.athleteId),
        'Unanimously passed B discard must appear in Shared Open Discard'
      );

      // Player C ends their regular turn without nominating (`AUCTION_PASS_TURN`) -> returns sequentially to Player A (Seat 0)!
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PASS_TURN' }), null);
      const mTurnABack = getSoccerMatch(mgr, code, 0);
      assert.equal(mTurnABack.auctionState!.nominatorSeatIndex, 0, 'Sequential rotation A->B->C->A preserved');

      console.log('✓ Test 2 passed: Multi-bidder raise, chained discard bid, unanimous-pass -> Shared Open Discard, Open Discard nomination, and A->B->C->A rotation');

      // -----------------------------------------------------------------------
      // TEST 3: Nominated rival outbid battle + single discard bidder wins at min
      // -----------------------------------------------------------------------
      const mA2 = getSoccerMatch(mgr, code, 0);
      const nextMkt = mA2.auctionState!.marketPlayers.find((item) => item.player.position === 'DEF')!;
      const aDefSlot = Object.keys(mA2.myPitchSlots).find(
        (k) => extractSlotPositionFromKey(k) === 'DEF'
      )!;
      const aCoinsBefore = mA2.auctionState!.myCoins;
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: nextMkt.player.athleteId,
        }),
        null
      );
      // B raises +25, C passes, A raises another +25, B passes -> A wins at nextMkt.price + 50!
      assert.equal(
        mgr.handleWsMessage(code, 1, {
          type: 'AUCTION_PLACE_BID',
          amount: nextMkt.price + AUCTION_BID_INCREMENT,
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PASS_BID' }), null);
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_PLACE_BID',
          amount: nextMkt.price + AUCTION_BID_INCREMENT * 2,
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PASS_BID' }), null);
      assert.equal(
        getSoccerMatch(mgr, code, 0).auctionState!.myCoins,
        aCoinsBefore - (nextMkt.price + AUCTION_BID_INCREMENT * 2)
      );
      assert.equal(
        mgr.handleWsMessage(code, 0, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: aDefSlot }),
        null
      );

      const singleLot = getSoccerMatch(mgr, code, 1).auctionState!.activeLot!;
      assert.ok(singleLot);
      const bCoinsBeforeSingle = getSoccerMatch(mgr, code, 1).auctionState!.myCoins;
      // Only B bids minimum, C passes -> B acquires at exact minimum bid price!
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PLACE_BID', amount: singleLot.basePrice }), null);
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PASS_BID' }), null);
      const m1SingleWin = getSoccerMatch(mgr, code, 1);
      assert.equal(m1SingleWin.auctionState!.activeLot?.phase, 'ASSIGN_SLOT');
      assert.equal(m1SingleWin.auctionState!.activeLot?.winnerSeatIndex, 1);
      assert.equal(
        m1SingleWin.auctionState!.myCoins,
        bCoinsBeforeSingle - singleLot.basePrice,
        'Single bidder must win at exact minimum bid price'
      );

      // Direct discard purchase must also be strictly rejected
      const directDiscardErr = mgr.handleWsMessage(code, 1, {
        type: 'AUCTION_BUY_DISCARD',
        athleteId: discardedByC.athleteId,
        slotKey: bCompatSlot,
      });
      assert.ok(directDiscardErr && directDiscardErr.toLowerCase().includes('disabled'));

      console.log('✓ Test 3 passed: Nominated multi-raise battle, single discard bidder min win & direct-buy block verified');
    }

    // -------------------------------------------------------------------------
    // TEST 4: 85+ Squad Points & 3+ Hot Teammates Final Whistle + Legend Trade
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'PowerTester',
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
      const legends = allPool
        .filter((c) => isLegendCard(c) && !isSpecialPlayerTeammate(c, hotCard))
        .sort((a, b) => b.fifaRating - a.fifaRating);
      const elites = allPool
        .filter((c) => getCardRarityKey(c) === 'ELITE' && !isSpecialPlayerTeammate(c, hotCard))
        .sort((a, b) => b.fifaRating - a.fifaRating);
      const golds = allPool
        .filter((c) => getCardRarityKey(c) === 'GOLD' && !isSpecialPlayerTeammate(c, hotCard))
        .sort((a, b) => b.fifaRating - a.fifaRating);
      const bronzes = allPool
        .filter((c) => getCardRarityKey(c) === 'BRONZE' && !isSpecialPlayerTeammate(c, hotCard));

      const buildXI = (
        desiredTeammateCount: number,
        preferHighTier: boolean
      ): Record<string, PlayerCard | null> => {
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
            picked = preferHighTier
              ? legends.find((c) => c.position === pos && !usedIds.has(c.athleteId)) ??
                elites.find((c) => c.position === pos && !usedIds.has(c.athleteId)) ??
                golds.find((c) => c.position === pos && !usedIds.has(c.athleteId)) ??
                allPool.find(
                  (c) =>
                    c.position === pos &&
                    !usedIds.has(c.athleteId) &&
                    !isSpecialPlayerTeammate(c, hotCard)
                )
              : bronzes.find((c) => c.position === pos && !usedIds.has(c.athleteId)) ??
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

      const xi2Tm = buildXI(2, true);
      const score2Tm = scoreSinglePlayerSquad({
        pitchSlots: xi2Tm,
        formation: frm,
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: hotCard,
        powerState: createInitialMatchPowerState(),
        isCaller: false,
        finishType: null,
        hotPlayerUnlocked: true,
      });
      assert.equal(score2Tm.canCallFinalWhistle, false, 'Must NOT unlock Final Whistle with only 2 teammates');

      const xiLowPts = buildXI(3, false);
      const scoreLowPts = scoreSinglePlayerSquad({
        pitchSlots: xiLowPts,
        formation: frm,
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: hotCard,
        powerState: createInitialMatchPowerState(),
        isCaller: false,
        finishType: null,
        hotPlayerUnlocked: true,
      });
      if (scoreLowPts.totalMatchPoints < 85) {
        assert.equal(scoreLowPts.canCallFinalWhistle, false, 'Must NOT unlock Final Whistle below 85 pts');
      }

      let xiWin = buildXI(3, true);
      const check3 = scoreSinglePlayerSquad({
        pitchSlots: xiWin,
        formation: frm,
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: hotCard,
        powerState: createInitialMatchPowerState(),
        isCaller: false,
        finishType: null,
        hotPlayerUnlocked: true,
      });
      if (check3.totalMatchPoints < 85) xiWin = buildXI(4, true);

      const scoreWin = scoreSinglePlayerSquad({
        pitchSlots: xiWin,
        formation: frm,
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: hotCard,
        powerState: createInitialMatchPowerState(),
        isCaller: true,
        finishType: 'FINAL_WHISTLE',
        hotPlayerUnlocked: true,
      });
      assert.ok(scoreWin.totalMatchPoints >= 85, `Expected >= 85 pts, got ${scoreWin.totalMatchPoints}`);
      assert.equal(scoreWin.canCallFinalWhistle, true);
      assert.equal(scoreWin.callerBonusPoints, 20);

      const evals = evaluateAllPowerCards(
        AUCTION_MODE_DEF,
        'Premier League',
        evaluateSquadMetrics(xiWin, frm, hotCard),
        createInitialMatchPowerState()
      );
      assert.equal(AUCTION_MODE_DEF.allowedPowerCards.length, 7);
      const legEval = evals.LEGEND_TRADE;
      if (legEval && legEval.status === 'READY' && legEval.tradeGroups.length > 0) {
        const grp = legEval.tradeGroups[0];
        const entry = grp.entries.find((e) => !isLegendCard(e.card));
        if (entry) {
          const restrictToSelectedLeague = shouldRestrictLegendsToSelectedLeagueForPower(
            AUCTION_MODE_DEF,
            'Premier League',
            'LEGEND_TRADE'
          );
          const candidates = getMatchingLegendsForReplacement(
            'LEGEND_TRADE',
            grp.groupKey,
            entry.card,
            'Premier League',
            getAllSquadCards(xiWin),
            { restrictToSelectedLeague }
          );
          if (candidates.length > 0) {
            const tradeRes = executeLegendaryTradePower(
              'LEGEND_TRADE',
              grp.groupKey,
              entry.slotKey,
              candidates[0],
              AUCTION_MODE_DEF,
              'Premier League',
              xiWin,
              frm,
              hotCard,
              createInitialMatchPowerState(),
              1
            );
            assert.equal(tradeRes.ok, true, `Legend Trade failed: ${tradeRes.error}`);
          }
        }
      }

      console.log('✓ Test 4 passed: 85+ PTS & 3+ Teammates Final Whistle + Legend Trade Power Cards verified');
    }

    // -------------------------------------------------------------------------
    // TEST 5: Bot Regular Turn Strategy & Discard Bidding AI
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'BotBidHost',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;
      mgr.handleWsMessage(code, 0, {
        type: 'UPDATE_CONFIG',
        patch: { maxPlayers: 3, fillWithBots: true },
      });
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      const m0 = getSoccerMatch(mgr, code, 0);
      const frm = FORMATIONS.find((f) => f.id === m0.myFormationId)!;
      const cfg = mergeAuctionConfig(AUCTION_DEFAULT_CONFIG);
      const pool = buildSingleLeagueMatchPool('Premier League', false);
      const hotTeammate = pool.find(
        (c) =>
          isSpecialPlayerTeammate(c, m0.specialCard) &&
          !getAllSquadCards(m0.myPitchSlots).some((s) => s.athleteId === c.athleteId)
      )!;
      assert.ok(hotTeammate, 'Expected an unowned Hot Player teammate in Premier League pool');

      // 5a. Bot Regular Turn AI chooses a valid purchase/power/end-turn decision
      const regDec = chooseAuctionBotRegularTurnAction({
        botFormation: frm,
        botPitchSlots: m0.myPitchSlots,
        botPowerState: createInitialMatchPowerState(),
        botCoins: 1500,
        marketPlayers: m0.auctionState!.marketPlayers.map((m) => m.player),
        discardMarket: [],
        mode: AUCTION_MODE_DEF,
        league: 'Premier League',
        specialCard: m0.specialCard,
        auctionConfig: cfg,
        unavailablePool: { athleteIds: new Set(), normalizedNames: new Set() },
        turnNumber: 1,
      });
      assert.ok(
        regDec.kind === 'NOMINATE_PLAYER' ||
          regDec.kind === 'EXECUTE_TRADE_POWER' ||
          regDec.kind === 'ACTIVATE_BONUS_POWER' ||
          regDec.kind === 'CALL_FINAL_WHISTLE',
        `Expected proactive regular-turn nomination decision with 1,500C, got ${regDec.kind}`
      );
      if (regDec.kind === 'NOMINATE_PLAYER') {
        const nominated = m0.auctionState!.marketPlayers.find((m) => m.player.athleteId === regDec.athleteId);
        assert.ok(nominated && !isLegendCard(nominated.player));
      }

      const basePrice = getPlayerMarketPrice(hotTeammate, cfg);
      const now = Date.now();

      // 5b. Bot MUST WAIT when activeBidderSeatIndex !== botSeatIndex
      const waitDec = chooseAuctionBotBidDecision({
        botName: 'SimBot',
        botSeatIndex: 1,
        botFormation: frm,
        botPitchSlots: m0.myPitchSlots,
        botPowerState: createInitialMatchPowerState(),
        botCoins: 1500,
        activeLot: {
          lotId: 'test-lot-wait',
          lotNumber: 1,
          source: 'OPEN_DISCARD',
          phase: 'BIDDING',
          player: hotTeammate,
          basePrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: 0,
          highestBidderSeat: null,
          highestBidderName: null,
          excludedSeatIndex: 0,
          excludedSeatName: 'PlayerA',
          eligibleSeatIndices: [1, 2],
          passedSeatIndices: [],
          activeBidderSeatIndex: 2,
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
      assert.notEqual(waitDec.kind, 'PLACE_BID', 'Bot must NOT bid out of turn');

      // 5c. On its active discard bid turn, Bot bids on Hot Player teammate
      const bidDec = chooseAuctionBotBidDecision({
        botName: 'SimBot',
        botSeatIndex: 1,
        botFormation: frm,
        botPitchSlots: m0.myPitchSlots,
        botPowerState: createInitialMatchPowerState(),
        botCoins: 1500,
        activeLot: {
          lotId: 'test-lot-1',
          lotNumber: 1,
          source: 'OPEN_DISCARD',
          phase: 'BIDDING',
          player: hotTeammate,
          basePrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: 0,
          highestBidderSeat: null,
          highestBidderName: null,
          excludedSeatIndex: 0,
          excludedSeatName: 'PlayerA',
          eligibleSeatIndices: [1, 2],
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
      assert.ok(
        bidDec.kind === 'PLACE_BID' || bidDec.kind === 'EXECUTE_TRADE_POWER',
        `Expected bot to bid on Hot Teammate, got ${bidDec.kind}`
      );

      // 5d. Bot excluded as discarder NEVER bids
      const excludedDec = chooseAuctionBotBidDecision({
        botName: 'SimBot',
        botSeatIndex: 1,
        botFormation: frm,
        botPitchSlots: m0.myPitchSlots,
        botPowerState: createInitialMatchPowerState(),
        botCoins: 1500,
        activeLot: {
          lotId: 'test-lot-2',
          lotNumber: 2,
          source: 'OPEN_DISCARD',
          phase: 'BIDDING',
          player: hotTeammate,
          basePrice,
          minIncrement: AUCTION_BID_INCREMENT,
          currentBid: 0,
          highestBidderSeat: null,
          highestBidderName: null,
          excludedSeatIndex: 1,
          excludedSeatName: 'SimBot',
          eligibleSeatIndices: [0, 2],
          passedSeatIndices: [],
          activeBidderSeatIndex: 2,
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
        turnNumber: 2,
      });
      assert.notEqual(excludedDec.kind, 'PLACE_BID', 'Excluded discarder bot must never bid');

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

      console.log('✓ Test 5 passed: Bot regular-turn market/discard AI, turn guard, thrower exclusion, and slot picker verified');
    }

    // -------------------------------------------------------------------------
    // TEST 6: Bankruptcy Elimination (out of coins without objectives -> OUT,
    // remaining managers keep playing, Last Manager Standing wins!)
    // -------------------------------------------------------------------------
    {
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'PlayerA',
        roomName: 'Bankruptcy Elimination Room',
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
          patch: { maxPlayers: 3, fillWithBots: false, auctionBudget: 500 },
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      // Step 6a: Player A nominates a cheap Bronze -> B goes ALL-IN (500C) -> C & A pass -> B wins with 0C!
      const mStart = getSoccerMatch(mgr, code, 0);
      const bStartCoins = getSoccerMatch(mgr, code, 1).auctionState!.myCoins;
      const cheapBuy1 =
        mStart.auctionState!.marketPlayers.find(
          (item) =>
            getCardRarityKey(item.player) === 'BRONZE' &&
            !isSpecialPlayerTeammate(item.player, mStart.specialCard)
        ) ?? mStart.auctionState!.marketPlayers[0];
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: cheapBuy1.player.athleteId,
        }),
        null
      );

      // B goes ALL-IN (500C) -> any remaining rival passes (or auto-passes since nobody can beat 500C+25) -> B wins with 0C!
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'AUCTION_PLACE_BID', amount: bStartCoins }), null);
      {
        let afterAllIn = getSoccerMatch(mgr, code, 1);
        let guard6 = 0;
        while (
          afterAllIn.auctionState?.activeLot?.phase === 'BIDDING' &&
          afterAllIn.auctionState.activeLot.activeBidderSeatIndex !== null &&
          guard6 < 4
        ) {
          assert.equal(
            mgr.handleWsMessage(code, afterAllIn.auctionState.activeLot.activeBidderSeatIndex, {
              type: 'AUCTION_PASS_BID',
            }),
            null
          );
          afterAllIn = getSoccerMatch(mgr, code, 1);
          guard6++;
        }
      }

      const m1Won = getSoccerMatch(mgr, code, 1);
      assert.equal(m1Won.auctionState!.myCoins, 0, 'PlayerB must be at 0 coins after all-in win');
      assert.equal(m1Won.auctionState!.activeLot?.phase, 'ASSIGN_SLOT');
      const bSlotWon = Object.keys(m1Won.myPitchSlots).find(
        (k) => extractSlotPositionFromKey(k) === m1Won.auctionState!.activeLot!.player.position
      )!;
      assert.equal(
        mgr.handleWsMessage(code, 1, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: bSlotWon }),
        null
      );

      // Pass through B's discard (C & A pass) so regular turn advances past B -> guarantees B's elimination!
      let snapCheck = getSoccerMatch(mgr, code, 0);
      let passGuard = 0;
      while (snapCheck.auctionState?.activeLot?.phase === 'BIDDING' && passGuard < 6) {
        const turnSeat = snapCheck.auctionState.activeLot.activeBidderSeatIndex;
        assert.ok(turnSeat !== null);
        assert.equal(mgr.handleWsMessage(code, turnSeat, { type: 'AUCTION_PASS_BID' }), null);
        snapCheck = getSoccerMatch(mgr, code, 0);
        passGuard++;
      }

      const roomAfterB = mgr.getSnapshotForSeat(code, 0)!;
      assert.equal(roomAfterB.status, 'PLAYING', 'Match MUST continue with surviving managers A & C');
      const m0AfterB = getSoccerMatch(mgr, code, 0);
      assert.ok(
        m0AfterB.auctionState!.eliminatedSeats?.includes(1),
        `Expected Seat 1 (PlayerB) to be eliminated, got ${JSON.stringify(m0AfterB.auctionState!.eliminatedSeats)}`
      );
      assert.equal(m0AfterB.auctionState!.nominatorSeatIndex, 2, 'Regular turn must skip eliminated B and land on C');

      // Eliminated Seat 1 must be blocked
      const elimErr = mgr.handleWsMessage(code, 1, { type: 'AUCTION_PASS_TURN' });
      assert.ok(elimErr && elimErr.toLowerCase().includes('eliminated'));

      // Step 6b: C ends turn -> A nominates another cheap Bronze -> C goes ALL-IN -> Last Manager Standing = A!
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PASS_TURN' }), null);
      const mAForC = getSoccerMatch(mgr, code, 0);
      assert.equal(mAForC.auctionState!.nominatorSeatIndex, 0);
      const cheapBuy2 =
        mAForC.auctionState!.marketPlayers.find(
          (item) =>
            getCardRarityKey(item.player) === 'BRONZE' &&
            !isSpecialPlayerTeammate(item.player, mAForC.specialCard)
        ) ?? mAForC.auctionState!.marketPlayers[0];
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: cheapBuy2.player.athleteId,
        }),
        null
      );

      const lotForC = getSoccerMatch(mgr, code, 2).auctionState!.activeLot!;
      assert.deepEqual(lotForC.eligibleSeatIndices, [0, 2], 'Only surviving managers A & C may bid');
      const cCoins = getSoccerMatch(mgr, code, 2).auctionState!.myCoins;
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'AUCTION_PLACE_BID', amount: cCoins }), null);

      const m2Won = getSoccerMatch(mgr, code, 2);
      assert.equal(m2Won.auctionState!.myCoins, 0);
      const cSlotWon = Object.keys(m2Won.myPitchSlots).find(
        (k) => extractSlotPositionFromKey(k) === m2Won.auctionState!.activeLot!.player.position
      )!;
      assert.equal(
        mgr.handleWsMessage(code, 2, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey: cSlotWon }),
        null
      );

      // Cycle any remaining discard/turn grace so C is eliminated if they had a READY power card
      let finalSnap = mgr.getSnapshotForSeat(code, 0)!;
      let cycleGuard = 0;
      while (finalSnap.status === 'PLAYING' && cycleGuard < 8) {
        const aucS = finalSnap.match?.kind === 'soccer' ? finalSnap.match.auctionState : null;
        if (!aucS) break;
        if (aucS.activeLot && aucS.activeLot.phase === 'BIDDING' && aucS.activeLot.activeBidderSeatIndex !== null) {
          assert.equal(
            mgr.handleWsMessage(code, aucS.activeLot.activeBidderSeatIndex, { type: 'AUCTION_PASS_BID' }),
            null
          );
        } else if (!aucS.activeLot) {
          assert.equal(mgr.handleWsMessage(code, aucS.nominatorSeatIndex, { type: 'AUCTION_PASS_TURN' }), null);
        }
        finalSnap = mgr.getSnapshotForSeat(code, 0)!;
        cycleGuard++;
      }

      assert.equal(finalSnap.status, 'ENDED', 'Match MUST end when only 1 surviving manager remains');
      assert.ok(finalSnap.match && finalSnap.match.kind === 'soccer');
      assert.equal(finalSnap.match.winnerSeat, 0, 'Surviving manager PlayerA (Seat 0) must win');
      assert.equal(finalSnap.match.finishReason, 'Last Manager Standing');
      assert.ok(finalSnap.match.auctionState?.eliminatedSeats?.includes(1));
      assert.ok(finalSnap.match.auctionState?.eliminatedSeats?.includes(2));

      console.log('✓ Test 6 passed: Bankruptcy elimination knocks out broke managers & Last Manager Standing wins!');
    }

    // -------------------------------------------------------------------------
    // TEST 7: League-Specific Legend Restriction for ALL Trade Power Cards &
    //         Legend Trade Exchange Permanently Retires Card (No Discard Bid)
    // -------------------------------------------------------------------------
    {
      const allTradePowers = [
        'LEGEND_TRADE',
        'COUNTRYMEN',
        'ELITE_SQUAD',
        'AMERICAN_CAPTAIN',
        'SAVANNAH',
        'RISING_SUN',
      ] as const;

      for (const powerId of allTradePowers) {
        assert.equal(
          shouldRestrictLegendsToSelectedLeagueForPower(AUCTION_MODE_DEF, 'Premier League', powerId),
          true,
          `${powerId} must restrict Legends to Premier League`
        );
        assert.equal(
          shouldRestrictLegendsToSelectedLeagueForPower(AUCTION_MODE_DEF, 'La Liga', powerId),
          true,
          `${powerId} must restrict Legends to La Liga`
        );
        assert.equal(
          shouldRestrictLegendsToSelectedLeagueForPower(AUCTION_MODE_DEF, 'World League', powerId),
          false,
          `${powerId} should allow cross-league Legends in World League`
        );
        assert.equal(
          shouldRestrictLegendsToSelectedLeagueForPower(AUCTION_MODE_DEF, 'Champions League', powerId),
          false,
          `${powerId} should allow cross-league Legends in Champions League`
        );
      }

      const premLegendIds = new Set(getLeagueLegends('Premier League').map((l) => l.athleteId));
      const premPool = buildSingleLeagueMatchPool('Premier League', false);
      const sampleAtt = premPool.find((c) => !isLegendCard(c))!;
      for (const powerId of allTradePowers) {
        const restrict = shouldRestrictLegendsToSelectedLeagueForPower(
          AUCTION_MODE_DEF,
          'Premier League',
          powerId
        );
        const matches = getMatchingLegendsForReplacement(
          powerId,
          sampleAtt.club,
          sampleAtt,
          'Premier League',
          [],
          { restrictToSelectedLeague: restrict }
        );
        for (const legend of matches) {
          assert.ok(
            premLegendIds.has(legend.athleteId),
            `${powerId} returned non-Premier League legend ${legend.name} in Premier League`
          );
        }
      }

      // Live MultiplayerRoomManager check: executing SOCCER_EXECUTE_TRADE_POWER retires the replaced card
      // permanently (NO discard bidding lot, NOT added to discardMarket or marketPlayers)
      const mgr = new MultiplayerRoomManager(
        () => {},
        () => {}
      );
      const created = mgr.createRoom({
        displayName: 'TradeHost',
        roomName: 'Legend Retire Room',
        sport: 'soccer',
        league: 'Premier League',
        soccerMode: AUCTION_MODE_DEF.id,
      });
      const code = created.room.code;
      assert.ok(!('error' in mgr.joinRoom(code, { displayName: 'TradeOpp1' })));
      assert.ok(!('error' in mgr.joinRoom(code, { displayName: 'TradeOpp2' })));
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'UPDATE_CONFIG',
          patch: { maxPlayers: 3, fillWithBots: false, auctionBudget: 1500 },
        }),
        null
      );
      assert.equal(mgr.handleWsMessage(code, 1, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 2, { type: 'SET_READY', ready: true }), null);
      assert.equal(mgr.handleWsMessage(code, 0, { type: 'START_MATCH' }), null);

      // Buy club/country/tier cards on Seat 0's turns until any Trade Power Card is READY
      let readyTrade:
        | { powerId: (typeof allTradePowers)[number]; groupKey: string; slotKey: string; card: PlayerCard }
        | null = null;

      const findReadyTrade = (snap: SoccerMatchSnapshot) => {
        const frm = FORMATIONS.find((f) => f.id === snap.myFormationId)!;
        const evals = evaluateAllPowerCards(
          AUCTION_MODE_DEF,
          'Premier League',
          evaluateSquadMetrics(snap.myPitchSlots, frm, snap.specialCard),
          snap.myPowerState
        );
        for (const powerId of allTradePowers) {
          const ev = evals[powerId];
          if (ev && ev.status === 'READY' && ev.tradeGroups.length > 0) {
            for (const grp of ev.tradeGroups) {
              const entry = grp.entries.find((e) => !isLegendCard(e.card));
              if (!entry) continue;
              const candidates = getMatchingLegendsForReplacement(
                powerId,
                grp.groupKey,
                entry.card,
                'Premier League',
                getAllSquadCards(snap.myPitchSlots),
                { restrictToSelectedLeague: true }
              );
              if (candidates.length > 0) {
                return { powerId, groupKey: grp.groupKey, slotKey: entry.slotKey, card: entry.card, legend: candidates[0] };
              }
            }
          }
        }
        return null;
      };

      let found = findReadyTrade(getSoccerMatch(mgr, code, 0));
      let guard = 0;
      while (!found && guard < 12) {
        const cur = getSoccerMatch(mgr, code, 0);
        const auc = cur.auctionState!;
        if (auc.activeLot && auc.activeLot.phase === 'BIDDING' && auc.activeLot.activeBidderSeatIndex !== null) {
          assert.equal(
            mgr.handleWsMessage(code, auc.activeLot.activeBidderSeatIndex, { type: 'AUCTION_PASS_BID' }),
            null
          );
          guard++;
          continue;
        }
        if (auc.nominatorSeatIndex !== 0) {
          assert.equal(mgr.handleWsMessage(code, auc.nominatorSeatIndex, { type: 'AUCTION_PASS_TURN' }), null);
          guard++;
          continue;
        }
        // Pick a market player sharing the most common club in Seat 0's XI
        const clubCounts = new Map<string, number>();
        for (const c of getAllSquadCards(cur.myPitchSlots)) {
          clubCounts.set(c.club, (clubCounts.get(c.club) ?? 0) + 1);
        }
        const targetClub = [...clubCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        const candidateItem =
          auc.marketPlayers.find((item) => item.player.club === targetClub && item.price <= auc.myCoins) ??
          auc.marketPlayers.find((item) => item.price <= auc.myCoins);
        if (!candidateItem) break;
        const slotKey = Object.keys(cur.myPitchSlots).find(
          (k) =>
            extractSlotPositionFromKey(k) === candidateItem.player.position &&
            cur.myPitchSlots[k]?.club !== targetClub
        ) ?? Object.keys(cur.myPitchSlots).find(
          (k) => extractSlotPositionFromKey(k) === candidateItem.player.position
        )!;
        assert.equal(
          mgr.handleWsMessage(code, 0, {
            type: 'AUCTION_NOMINATE_PLAYER',
            athleteId: candidateItem.player.athleteId,
          }),
          null
        );
        // Opponents pass on Seat 0's nomination -> Seat 0 wins & slots card -> opponents pass on discard bid
        let bidGuard = 0;
        let midSnap = getSoccerMatch(mgr, code, 0);
        while (midSnap.auctionState?.activeLot && bidGuard < 10) {
          const lot = midSnap.auctionState.activeLot;
          if (lot.phase === 'BIDDING' && lot.activeBidderSeatIndex !== null) {
            assert.equal(mgr.handleWsMessage(code, lot.activeBidderSeatIndex, { type: 'AUCTION_PASS_BID' }), null);
          } else if (lot.phase === 'ASSIGN_SLOT' && lot.winnerSeatIndex === 0) {
            assert.equal(mgr.handleWsMessage(code, 0, { type: 'AUCTION_ASSIGN_WON_CARD', slotKey }), null);
          } else {
            break;
          }
          midSnap = getSoccerMatch(mgr, code, 0);
          bidGuard++;
        }
        found = findReadyTrade(getSoccerMatch(mgr, code, 0));
        guard++;
      }

      assert.ok(found, 'Expected to assemble a READY Trade Power Card for Seat 0');
      readyTrade = found;
      const beforeTrade = getSoccerMatch(mgr, code, 0);
      assert.equal(beforeTrade.auctionState!.activeLot, null, 'Expected no active bid before trade');
      const retiredBefore = beforeTrade.auctionState!.retiredCount;

      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'SOCCER_EXECUTE_TRADE_POWER',
          powerId: readyTrade.powerId,
          groupKey: readyTrade.groupKey,
          slotKey: readyTrade.slotKey,
          legendId: found.legend.athleteId,
        }),
        null
      );

      const afterTrade = getSoccerMatch(mgr, code, 0);
      assert.equal(
        afterTrade.auctionState!.activeLot,
        null,
        'Legend exchange via Power Card MUST NOT trigger discard bidding'
      );
      assert.equal(
        afterTrade.auctionState!.retiredCount,
        retiredBefore + 1,
        'Exchanged card must be permanently retired from the match'
      );
      assert.equal(
        afterTrade.auctionState!.discardMarket.some((d) => d.player.athleteId === readyTrade!.card.athleteId),
        false,
        'Exchanged card must NOT enter Shared Open Discard'
      );
      assert.equal(
        afterTrade.auctionState!.marketPlayers.some((m) => m.player.athleteId === readyTrade!.card.athleteId),
        false,
        'Exchanged card must NOT reappear in Market Players'
      );
      const installedCard = afterTrade.myPitchSlots[readyTrade.slotKey];
      assert.ok(installedCard && isLegendCard(installedCard), 'Expected Legend installed in traded slot');
      assert.ok(
        premLegendIds.has(installedCard.athleteId),
        'Installed Legend must belong to Premier League'
      );

      console.log('✓ Test 7 passed: All Trade Power Cards enforce selected-league Legends & permanently retire exchanged cards without bidding!');

      // -----------------------------------------------------------------------
      // TEST 8: Randomized Formations Locked + Power Cards Allowed ONLY on
      //         Regular Nomination Turn (Blocked Out-of-Turn & During Bidding)
      // -----------------------------------------------------------------------
      const altFormation = FORMATIONS.find((f) => f.id !== afterTrade.myFormationId)!;
      const lockErr = mgr.handleWsMessage(code, 0, {
        type: 'AUCTION_SET_FORMATION',
        formationId: altFormation.id,
      });
      assert.ok(
        lockErr && lockErr.toLowerCase().includes('locked'),
        `Expected formation change to be rejected in Auction Mode, got: ${lockErr}`
      );
      assert.equal(
        getSoccerMatch(mgr, code, 0).myFormationId,
        afterTrade.myFormationId,
        'Formation must remain unchanged'
      );

      // Out-of-turn Power Card usage (Seat 1 during Seat 0's nomination turn) MUST be rejected
      const outTurnPowerErr = mgr.handleWsMessage(code, 1, {
        type: 'SOCCER_ACTIVATE_BONUS_POWER',
        powerId: 'EURO_GLORY',
      });
      assert.ok(
        outTurnPowerErr && outTurnPowerErr.toLowerCase().includes('choosing a player to bid'),
        `Expected out-of-turn Power Card rejection, got: ${outTurnPowerErr}`
      );

      // Seat 0 nominates a player -> activeLot opens -> Seat 0 CANNOT use Power Cards during active bidding
      const mSeat0 = getSoccerMatch(mgr, code, 0);
      const nomTarget = mSeat0.auctionState!.marketPlayers[0];
      assert.equal(
        mgr.handleWsMessage(code, 0, {
          type: 'AUCTION_NOMINATE_PLAYER',
          athleteId: nomTarget.player.athleteId,
        }),
        null
      );
      const duringBidPowerErr = mgr.handleWsMessage(code, 0, {
        type: 'SOCCER_ACTIVATE_BONUS_POWER',
        powerId: 'EURO_GLORY',
      });
      assert.ok(
        duringBidPowerErr && duringBidPowerErr.toLowerCase().includes('choosing a player to bid'),
        `Expected during-bidding Power Card rejection, got: ${duringBidPowerErr}`
      );

      console.log('✓ Test 8 passed: Locked formations & nomination-turn-only Power Card rules verified!');
    }

    console.log('ALL REAL-TIME DISCARD BIDDING AUCTION TESTS PASSED!');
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
