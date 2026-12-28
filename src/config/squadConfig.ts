import { TEAMMATE_SYNERGY_RULES } from './rulesConfig.ts';

/**
 * NBA and NFL matches are played without a clock for now: no time limit on a bid, a Snatch choice or a trivia question.
 * Turn this on to give them the clocks of the soccer modes. The rest of their rules already come from rulesConfig.
 */
export const SQUAD_CLOCKS_ON: boolean = false;

/** Play moves on without a manager who has left the match, once they have been gone this long. */
export const SQUAD_ABSENT_MANAGER_SEC = 30;

export const SQUAD_SNATCH_CHOICE_SEC = 30;

/** Points and Hot Player teammates that win every NBA and NFL mode. */
export const SQUAD_TARGET_SCORE = 85;
export const SQUAD_TEAMMATES_REQUIRED = TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle;

/** A Hot Player's team needs enough players for the managers to fight over. */
export const SQUAD_HOT_TEAM_MIN_PLAYERS = 6;
