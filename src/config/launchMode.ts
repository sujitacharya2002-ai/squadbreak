/**
 * SquadBreak Launch Mode Configuration
 *
 * When `MULTIPLAYER_ONLY_LAUNCH` is `true`, the application launches as
 * "SquadBreak Multiplayer" — focused exclusively on Multiplayer rooms,
 * invite codes/links, Mystery Mode, and Auction Mode.
 *
 * All other gameplay modes remain fully backed up and untouched in the codebase:
 * - Single Player Soccer Arena (`src/components/TacticalSandbox.tsx`)
 * - Solo Auction Session (`src/components/SinglePlayerAuctionSession.tsx`)
 * - Single Player Dashboard & Profile (`src/components/SinglePlayerDashboard.tsx`)
 * - Single Player Challenges (`src/components/SinglePlayerChallengesView.tsx`)
 * - Single Player Collection (`src/components/SinglePlayerCollectionView.tsx`)
 * - Basketball / NBA 5-Card Court (`src/components/NbaTacticalSandbox.tsx`)
 * - Practice Tutorial Modes (`TacticalSandbox` / `NbaTacticalSandbox` practice flows)
 * - 4-Sport Hub & Sport Mode Selector (`src/App.tsx` legacy views)
 *
 * To restore all backed-up gameplay modes later, set `MULTIPLAYER_ONLY_LAUNCH = false`.
 */
export const MULTIPLAYER_ONLY_LAUNCH: boolean = true;

export const LAUNCH_BRAND_TITLE = MULTIPLAYER_ONLY_LAUNCH
  ? 'SquadBreak Multiplayer'
  : 'SquadBreak';
