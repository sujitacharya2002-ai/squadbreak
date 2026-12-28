import React from 'react';
import { NBA10_POWER_CARDS, NBA10_SLOT_BY_ID, NBA10_SLOT_IDS } from '../../data/nba10Config';
import { toNbaTradingCard } from '../../data/squadCards';
import { tryReplaceOrInsertInSlot, trySwapNba10Slots } from '../../engine/nba10Engine';
import type { Nba10LineupSlots, Nba10MatchSnapshot, Nba10Player, Nba10SlotId } from '../../types/nba10';
import { SPEC_POWER_THEMES } from '../PowerTradingCard';
import { SquadArena, type SquadArenaProps } from '../squad/SquadArena';
import type { SquadSport } from '../squad/squadSport';
import { NbaCourt } from './NbaCourt';

const ART = '/src/assets/images';

const NBA: SquadSport = {
  name: 'NBA',
  actionPrefix: 'NBA10',
  surfaceName: 'court',
  surfaceColor: '#E8964A',
  Surface: NbaCourt,
  backdrop: '/assets/squadbreak/court-night.jpg',
  deckVariant: 'HOOPS',
  slotIds: NBA10_SLOT_IDS,
  slotById: NBA10_SLOT_BY_ID,
  rows: [
    { key: 'GUARDS', pos: 'ATK', label: 'Guards', indices: [0, 1, 2] },
    { key: 'FORWARDS', pos: 'ATK', label: 'Forwards', indices: [3, 4, 5] },
    { key: 'BIGS', pos: 'ATK', label: 'Center and utility', indices: [6, 7, 8, 9] },
  ],
  canPlace: (slots, player, slotId) =>
    tryReplaceOrInsertInSlot(slots as Nba10LineupSlots, player as Nba10Player, slotId as Nba10SlotId),
  canSwap: (slots, from, to) => trySwapNba10Slots(slots as Nba10LineupSlots, from as Nba10SlotId, to as Nba10SlotId),
  positions: ['PG', 'SG', 'SF', 'PF', 'C'],
  toTradingCard: toNbaTradingCard,
  powerCards: NBA10_POWER_CARDS,
  powerLooks: {
    ALL_STARS: { theme: SPEC_POWER_THEMES.GOLDMAN, art: `${ART}/power_nba_all_stars.jpg` },
    CONFERENCE: { theme: SPEC_POWER_THEMES.COUNTRYMEN, art: `${ART}/power_nba_conference.jpg` },
    CLUBSIDE: { theme: SPEC_POWER_THEMES.SAVANNAH, art: `${ART}/power_nba_clubside.jpg` },
    GOLDEN_HOOPS: { theme: SPEC_POWER_THEMES.LEGEND_TRADE, art: `${ART}/power_nba_golden_hoops.jpg` },
    // The same card as in soccer and cricket
    ELITEMAN: { theme: SPEC_POWER_THEMES.ELITE_SQUAD, art: `${ART}/power_elite_squad_1797570217875.jpg` },
    BACKCOURT_KINGS: { theme: SPEC_POWER_THEMES.RISING_SUN, art: `${ART}/power_nba_backcourt_kings.jpg` },
    FRONTCOURT_FORCE: { theme: SPEC_POWER_THEMES.CHEMISTRY, art: `${ART}/power_nba_frontcourt_force.jpg` },
    FRANCHISE_TOUR: { theme: SPEC_POWER_THEMES.EURO_GLORY, art: `${ART}/power_nba_franchise_tour.jpg` },
  },
};

type NbaMultiplayerArenaProps = Omit<SquadArenaProps, 'sport' | 'match'> & { match: Nba10MatchSnapshot };

export const NbaMultiplayerArena: React.FC<NbaMultiplayerArenaProps> = (props) => <SquadArena sport={NBA} {...props} />;
