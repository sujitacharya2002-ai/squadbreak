import React from 'react';
import { NBA10_SLOT_BY_ID } from '../../data/nba10Config';
import { toNbaTradingCard } from '../../data/squadCards';
import { SQUAD_RULES } from '../../engine/squadEngine';
import { SPEC_POWER_THEMES } from '../PowerTradingCard';
import { SquadArena, type SquadArenaProps } from '../squad/SquadArena';
import type { SquadSport } from '../squad/squadSport';
import type { Nba10SlotId } from '../../types/nba10';
import { NbaCourt } from './NbaCourt';

const ART = '/src/assets/images';

const NBA: SquadSport = {
  rules: SQUAD_RULES.nba10,
  surfaceName: 'court',
  surfaceColor: '#E8964A',
  Surface: NbaCourt,
  backdrop: '/assets/squadbreak/court-night.jpg',
  deckVariant: 'HOOPS',
  slotById: NBA10_SLOT_BY_ID,
  // The five who play, with the big men under the basket and the point guard out in front, then the bench
  formation: {
    stageClassName: 'nba-court-stage',
    cardShare: 0.155,
    cardsHigh: 3.08,
    subs: { slotIds: ['G', 'F', 'UTIL1', 'UTIL2', 'UTIL3'], scale: 0.86 },
    spots: {
      PF: [0.345, 0.012],
      C: [0.655, 0.012],
      SF: [0.12, 0.26],
      SG: [0.88, 0.26],
      PG: [0.5, 0.52],
      G: [0.14, 0.982],
      F: [0.325, 0.982],
      UTIL1: [0.51, 0.982],
      UTIL2: [0.695, 0.982],
      UTIL3: [0.88, 0.982],
    } satisfies Record<Nba10SlotId, readonly [number, number]>,
  },
  positions: ['PG', 'SG', 'SF', 'PF', 'C'],
  toTradingCard: toNbaTradingCard,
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

export const NbaMultiplayerArena: React.FC<Omit<SquadArenaProps, 'sport'>> = (props) => <SquadArena sport={NBA} {...props} />;
