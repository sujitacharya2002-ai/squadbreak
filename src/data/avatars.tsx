import React from 'react';
import menSoccerFace from '../assets/images/avatar_face_soccer_1798668889440.jpg';
import menBasketballFace from '../assets/images/avatar_face_basketball_1798668890873.jpg';
import menFootballFace from '../assets/images/avatar_face_football_1798668890970.jpg';
import menCricketFace from '../assets/images/avatar_face_cricket_1798668890568.jpg';
import womenSoccerFace from '../assets/images/avatar_female_soccer_1798669016299.jpg';
import womenBasketballFace from '../assets/images/avatar_female_basketball_1798669016821.jpg';
import womenFootballFace from '../assets/images/avatar_female_football_1798669016610.jpg';
import womenCricketFace from '../assets/images/avatar_female_cricket_1798669016824.jpg';

export interface SportAvatarDef {
  id: string;
  label: string;
  group: 'men' | 'women';
  sport: 'soccer' | 'nba' | 'nfl' | 'cricket';
  image: string;
  bg: string;
  accent: string;
}

export const DEFAULT_AVATAR_ID = 'men-soccer';

export const SPORT_AVATARS: readonly SportAvatarDef[] = [
  // Men's (4 sports)
  {
    id: 'men-soccer',
    label: 'Soccer',
    group: 'men',
    sport: 'soccer',
    image: menSoccerFace,
    bg: 'radial-gradient(circle at 30% 25%, #38bdf8 0%, #0369a1 60%, #0c2340 100%)',
    accent: '#7dd3fc',
  },
  {
    id: 'men-basketball',
    label: 'Basketball',
    group: 'men',
    sport: 'nba',
    image: menBasketballFace,
    bg: 'radial-gradient(circle at 30% 25%, #fb923c 0%, #c2410c 60%, #3b1306 100%)',
    accent: '#fdba74',
  },
  {
    id: 'men-football',
    label: 'Football',
    group: 'men',
    sport: 'nfl',
    image: menFootballFace,
    bg: 'radial-gradient(circle at 30% 25%, #f87171 0%, #991b1b 60%, #2e0909 100%)',
    accent: '#fca5a5',
  },
  {
    id: 'men-cricket',
    label: 'Cricket',
    group: 'men',
    sport: 'cricket',
    image: menCricketFace,
    bg: 'radial-gradient(circle at 30% 25%, #34d399 0%, #047857 60%, #06281e 100%)',
    accent: '#6ee7b7',
  },
  // Women's (4 sports)
  {
    id: 'women-soccer',
    label: 'Soccer',
    group: 'women',
    sport: 'soccer',
    image: womenSoccerFace,
    bg: 'radial-gradient(circle at 30% 25%, #38bdf8 0%, #0369a1 60%, #0c2340 100%)',
    accent: '#7dd3fc',
  },
  {
    id: 'women-basketball',
    label: 'Basketball',
    group: 'women',
    sport: 'nba',
    image: womenBasketballFace,
    bg: 'radial-gradient(circle at 30% 25%, #fb923c 0%, #c2410c 60%, #3b1306 100%)',
    accent: '#fdba74',
  },
  {
    id: 'women-football',
    label: 'Football',
    group: 'women',
    sport: 'nfl',
    image: womenFootballFace,
    bg: 'radial-gradient(circle at 30% 25%, #f87171 0%, #991b1b 60%, #2e0909 100%)',
    accent: '#fca5a5',
  },
  {
    id: 'women-cricket',
    label: 'Cricket',
    group: 'women',
    sport: 'cricket',
    image: womenCricketFace,
    bg: 'radial-gradient(circle at 30% 25%, #34d399 0%, #047857 60%, #06281e 100%)',
    accent: '#6ee7b7',
  },
];

export function getSportAvatar(id?: string): SportAvatarDef {
  return SPORT_AVATARS.find((a) => a.id === id) ?? SPORT_AVATARS[0];
}

interface SportAvatarProps {
  avatarId?: string;
  size?: number | string;
  className?: string;
  alt?: string;
}

export const SportAvatar: React.FC<SportAvatarProps> = ({
  avatarId,
  size = 40,
  className = '',
  alt,
}) => {
  const def = getSportAvatar(avatarId);
  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
      className={`inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden select-none ${className}`}
      style={{
        width: size,
        height: size,
        background: def.bg,
        boxShadow: `inset 0 0 0 2px ${def.accent}99`,
      }}
    >
      <img
        src={def.image}
        alt={alt ?? ''}
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-top"
      />
    </span>
  );
};
