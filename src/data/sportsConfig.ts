export type HubSportId = 'soccer' | 'nba' | 'cricket' | 'nfl';

export type SharedSportModeId = 'mode-auction' | 'mode-mystery' | 'mode-trivia';

export interface HubSportDef {
  id: HubSportId;
  name: string;
  /** Upright photo on the opening page. */
  photo: string;
  /** Picture on the lobby's Trivia card. */
  triviaPhoto: string;
  /** Full-screen picture behind the sport's own homepage. */
  backdrop: string;
  accentColor: string;
  /** Whether rooms can be created for it. The others only show their cards. */
  playable: boolean;
}

const ART = '/assets/squadbreak';

/** The four sports, in the order the opening page shows them. */
export const HUB_SPORTS: readonly HubSportDef[] = [
  {
    id: 'soccer',
    name: 'Soccer',
    photo: `${ART}/sport-soccer.webp`,
    triviaPhoto: `${ART}/mode-trivia.jpg`,
    backdrop: `${ART}/pitch-night.jpg`,
    accentColor: '#38BDF8',
    playable: true,
  },
  {
    id: 'nba',
    name: 'NBA',
    photo: `${ART}/sport-nba.webp`,
    triviaPhoto: `${ART}/mode-trivia-nba.jpg`,
    backdrop: `${ART}/court-night.jpg`,
    accentColor: '#FB923C',
    playable: true,
  },
  {
    id: 'cricket',
    name: 'Cricket',
    photo: `${ART}/sport-cricket.webp`,
    triviaPhoto: `${ART}/mode-trivia-cricket.jpg`,
    backdrop: `${ART}/cricket-night.jpg`,
    accentColor: '#2EE8B5',
    playable: true,
  },
  {
    id: 'nfl',
    name: 'NFL',
    photo: `${ART}/sport-nfl.webp`,
    triviaPhoto: `${ART}/mode-trivia-nfl.jpg`,
    backdrop: `${ART}/field-night.jpg`,
    accentColor: '#F87171',
    playable: true,
  },
];

export const getHubSport = (id: HubSportId): HubSportDef => HUB_SPORTS.find((sport) => sport.id === id) ?? HUB_SPORTS[0];

/** A room can only be opened for a sport with matches, so the rest fall back to soccer. */
export const getRoomSport = (id: HubSportId): HubSportId => (getHubSport(id).playable ? id : 'soccer');
