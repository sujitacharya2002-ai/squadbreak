import React from 'react';
import { NFL11_POWER_CARDS, NFL11_SLOT_BY_ID, NFL11_SLOT_IDS } from '../../data/nfl11Config';
import { toNflTradingCard } from '../../data/squadCards';
import { tryReplaceOrInsertInSlot, trySwapNfl11Slots } from '../../engine/nfl11Engine';
import type { Nfl11LineupSlots, Nfl11MatchSnapshot, Nfl11Player, Nfl11SlotId } from '../../types/nfl11';
import { SPEC_POWER_THEMES } from '../PowerTradingCard';
import { SquadArena, type SquadArenaProps } from '../squad/SquadArena';
import type { SquadSport } from '../squad/squadSport';
import { NflField } from './NflField';

const ART = '/src/assets/images';

const NFL: SquadSport = {
  name: 'NFL',
  actionPrefix: 'NFL11',
  surfaceName: 'field',
  surfaceColor: '#4F9E2C',
  Surface: NflField,
  backdrop: '/assets/squadbreak/field-night.jpg',
  deckVariant: 'GRIDIRON',
  slotIds: NFL11_SLOT_IDS,
  slotById: NFL11_SLOT_BY_ID,
  rows: [],
  // Two at the back, three behind the line, a wide receiver on each side and four on the line
  formation: {
    stageClassName: 'nfl-field-stage',
    cardShare: 0.135,
    cardsHigh: 2.4,
    spots: {
      S: [0.36, 0],
      CB: [0.64, 0],
      RB1: [0.22, 0.28],
      QB: [0.5, 0.28],
      RB2: [0.78, 0.28],
      WR1: [0.075, 0.63],
      WR2: [0.925, 0.63],
      TE: [0.215, 0.99],
      DL: [0.405, 0.99],
      LB: [0.595, 0.99],
      K: [0.785, 0.99],
    } satisfies Record<Nfl11SlotId, readonly [number, number]>,
  },
  canPlace: (slots, player, slotId) =>
    tryReplaceOrInsertInSlot(slots as Nfl11LineupSlots, player as Nfl11Player, slotId as Nfl11SlotId),
  canSwap: (slots, from, to) => trySwapNfl11Slots(slots as Nfl11LineupSlots, from as Nfl11SlotId, to as Nfl11SlotId),
  positions: ['QB', 'RB', 'WR', 'TE', 'DL', 'LB', 'CB', 'S', 'K'],
  toTradingCard: toNflTradingCard,
  powerCards: NFL11_POWER_CARDS,
  powerLooks: {
    PRO_BOWL: { theme: SPEC_POWER_THEMES.GOLDMAN, art: `${ART}/power_nfl_pro_bowl.jpg` },
    CONFERENCE: { theme: SPEC_POWER_THEMES.COUNTRYMEN, art: `${ART}/power_nfl_conference.jpg` },
    CLUBSIDE: { theme: SPEC_POWER_THEMES.SAVANNAH, art: `${ART}/power_nfl_clubside.jpg` },
    GOLDEN_GRIDIRON: { theme: SPEC_POWER_THEMES.LEGEND_TRADE, art: `${ART}/power_nfl_golden_gridiron.jpg` },
    // The same card as in soccer, cricket and the NBA
    ELITEMAN: { theme: SPEC_POWER_THEMES.ELITE_SQUAD, art: `${ART}/power_elite_squad_1797570217875.jpg` },
    TOUCHDOWN_DUO: { theme: SPEC_POWER_THEMES.RISING_SUN, art: `${ART}/power_nfl_touchdown_duo.jpg` },
    IRON_DEFENSE: { theme: SPEC_POWER_THEMES.CHEMISTRY, art: `${ART}/power_nfl_iron_defense.jpg` },
    FRANCHISE_TOUR: { theme: SPEC_POWER_THEMES.EURO_GLORY, art: `${ART}/power_nfl_franchise_tour.jpg` },
  },
};

type NflMultiplayerArenaProps = Omit<SquadArenaProps, 'sport' | 'match'> & { match: Nfl11MatchSnapshot };

export const NflMultiplayerArena: React.FC<NflMultiplayerArenaProps> = (props) => <SquadArena sport={NFL} {...props} />;
