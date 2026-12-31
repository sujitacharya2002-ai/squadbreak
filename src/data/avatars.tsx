import React, { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';
import soccerPair from '../assets/images/avatar_cartoon_pair_soccer_1798691799520.jpg';
import basketballPair from '../assets/images/avatar_cartoon_pair_basketball_1798691800240.jpg';
import footballPair from '../assets/images/avatar_cartoon_pair_football_1798691800071.jpg';
import cricketPair from '../assets/images/avatar_cartoon_pair_cricket_1798691801986.jpg';

export interface SportAvatarDef {
  id: string;
  label: string;
  group: 'men' | 'women';
  sport: 'soccer' | 'nba' | 'nfl' | 'cricket';
  image: string;
  panel: 'left' | 'right';
  topOffset: string;
  edgeOffset: string;
  widthPct: string;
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
    image: soccerPair,
    panel: 'left',
    topOffset: '-1%',
    edgeOffset: '-0.5%',
    widthPct: '206%',
    bg: 'radial-gradient(circle at 30% 25%, #38bdf8 0%, #0369a1 60%, #0c2340 100%)',
    accent: '#7dd3fc',
  },
  {
    id: 'men-basketball',
    label: 'Basketball',
    group: 'men',
    sport: 'nba',
    image: basketballPair,
    panel: 'left',
    topOffset: '-2%',
    edgeOffset: '-2.5%',
    widthPct: '208%',
    bg: 'radial-gradient(circle at 30% 25%, #f87171 0%, #991b1b 60%, #2e0909 100%)',
    accent: '#fca5a5',
  },
  {
    id: 'men-football',
    label: 'Football',
    group: 'men',
    sport: 'nfl',
    image: footballPair,
    panel: 'left',
    topOffset: '-1%',
    edgeOffset: '-0.5%',
    widthPct: '206%',
    bg: 'radial-gradient(circle at 30% 25%, #6366f1 0%, #1e3a8a 60%, #0f172a 100%)',
    accent: '#a5b4fc',
  },
  {
    id: 'men-cricket',
    label: 'Cricket',
    group: 'men',
    sport: 'cricket',
    image: cricketPair,
    panel: 'left',
    topOffset: '-1%',
    edgeOffset: '-0.5%',
    widthPct: '206%',
    bg: 'radial-gradient(circle at 30% 25%, #34d399 0%, #047857 60%, #06281e 100%)',
    accent: '#6ee7b7',
  },
  // Women's (4 sports)
  {
    id: 'women-soccer',
    label: 'Soccer',
    group: 'women',
    sport: 'soccer',
    image: soccerPair,
    panel: 'right',
    topOffset: '-1%',
    edgeOffset: '-0.5%',
    widthPct: '206%',
    bg: 'radial-gradient(circle at 30% 25%, #22d3ee 0%, #0e7490 60%, #083344 100%)',
    accent: '#67e8f9',
  },
  {
    id: 'women-basketball',
    label: 'Basketball',
    group: 'women',
    sport: 'nba',
    image: basketballPair,
    panel: 'right',
    topOffset: '-2%',
    edgeOffset: '-0.5%',
    widthPct: '206%',
    bg: 'radial-gradient(circle at 30% 25%, #fb923c 0%, #c2410c 60%, #3b1306 100%)',
    accent: '#fdba74',
  },
  {
    id: 'women-football',
    label: 'Football',
    group: 'women',
    sport: 'nfl',
    image: footballPair,
    panel: 'right',
    topOffset: '-1%',
    edgeOffset: '-0.5%',
    widthPct: '206%',
    bg: 'radial-gradient(circle at 30% 25%, #818cf8 0%, #3730a3 60%, #1e1b4b 100%)',
    accent: '#c7d2fe',
  },
  {
    id: 'women-cricket',
    label: 'Cricket',
    group: 'women',
    sport: 'cricket',
    image: cricketPair,
    panel: 'right',
    topOffset: '-1%',
    edgeOffset: '-0.5%',
    widthPct: '206%',
    bg: 'radial-gradient(circle at 30% 25%, #2dd4bf 0%, #0f766e 60%, #042f2e 100%)',
    accent: '#5eead4',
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
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [def.image]);

  return (
    <span
      role={alt ? 'img' : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden select-none ${className}`}
      style={{
        width: size,
        height: size,
        background: def.bg,
        boxShadow: `inset 0 0 0 2px ${def.accent}99`,
      }}
    >
      {imgFailed ? (
        <UserRound className="h-[58%] w-[58%] text-white/90" aria-hidden="true" />
      ) : (
        <img
          src={def.image}
          alt={alt ?? ''}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute max-w-none h-auto pointer-events-none select-none"
          style={{
            width: def.widthPct,
            top: def.topOffset,
            ...(def.panel === 'left'
              ? { left: def.edgeOffset }
              : { right: def.edgeOffset }),
          }}
        />
      )}
    </span>
  );
};
