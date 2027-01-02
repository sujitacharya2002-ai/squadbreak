/** The clocks of a Quest Mode draft round, in seconds. */
export const DRAFT_TIMES = {
  /** Look at the clues. Nobody can pick yet. */
  clues: 10,
  /** Pick the players. */
  pick: 30,
  /** Add the picked players to the squad, or discard them. */
  resolve: 45,
  /** Once one manager is ready for the next draft, the others have this long. */
  othersReady: 30,
} as const;

export const DRAFT_PICKS_PER_PLAYER = 3;
