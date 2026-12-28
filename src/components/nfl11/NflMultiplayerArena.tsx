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

const places = (...ids: Nfl11SlotId[]) => ids.map((id) => NFL11_SLOT_IDS.indexOf(id));

const NFL: SquadSport = {
  name: 'NFL',
  actionPrefix: 'NFL11',
  surfaceName: 'field',
  surfaceColor: '#2C8A45',
  Surface: NflField,
  backdrop: '/assets/squadbreak/field-night.jpg',
  deckVariant: 'GRIDIRON',
  slotIds: NFL11_SLOT_IDS,
  slotById: NFL11_SLOT_BY_ID,
  // The offense attacks upwards: receivers in front, then the backfield, with the defense behind the ball
  rows: [
    { key: 'RECEIVERS', pos: 'ATK', label: 'Receivers and kicker', indices: places('WR1', 'TE', 'K', 'WR2') },
    { key: 'BACKFIELD', pos: 'ATK', label: 'Backfield', indices: places('RB1', 'QB', 'RB2') },
    { key: 'DEFENSE', pos: 'ATK', label: 'Defense', indices: places('DL', 'LB', 'CB', 'S') },
  ],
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
