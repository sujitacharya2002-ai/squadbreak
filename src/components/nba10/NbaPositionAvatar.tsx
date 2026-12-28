import React from 'react';
import type { Nba10AvatarType } from '../../types/nba10';

interface NbaPositionAvatarProps {
  avatarType: Nba10AvatarType;
  accentColor?: string;
  jerseyColor?: string;
  className?: string;
}

/**
 * Five strictly faceless, reusable basketball position avatars.
 * Shared across all players of the same primary position.
 * No real player faces, likenesses, or official franchise logos.
 */
export const NbaPositionAvatar: React.FC<NbaPositionAvatarProps> = React.memo(
  ({
    avatarType,
    accentColor = '#F59E0B',
    jerseyColor = '#1E293B',
    className = 'w-full h-full',
  }) => {
    return (
      <svg
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        {/* Subtle floor shadow */}
        <ellipse cx="40" cy="72" rx="22" ry="4" fill="rgba(0,0,0,0.35)" />

        {avatarType === 'PG_HANDLER' && (
          <g>
            {/* Head (faceless) */}
            <circle cx="38" cy="18" r="7.5" fill="#E2E8F0" fillOpacity="0.92" />
            {/* Torso / jersey angled low dribbling */}
            <path
              d="M27 30C27 26.5 31 25 38 25C45 25 49 26.5 49 30L46 50H30L27 30Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="1.6"
            />
            {/* Jersey chevron trim */}
            <path d="M33 25L38 31L43 25" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
            {/* Legs athletic bend */}
            <path d="M32 50L25 69M44 50L50 69" stroke="#CBD5E1" strokeWidth="5.2" strokeLinecap="round" />
            {/* Left guard arm */}
            <path d="M28 30L18 39L23 44" stroke="#E2E8F0" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Right dribble arm */}
            <path d="M48 30L56 41L59 50" stroke="#E2E8F0" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Basketball being dribbled low */}
            <circle cx="60" cy="58" r="7.5" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.2" />
            <path d="M52.5 58H67.5M60 50.5V65.5" stroke="#431407" strokeWidth="1" />
          </g>
        )}

        {avatarType === 'SG_SHOOTER' && (
          <g>
            {/* Head (faceless) */}
            <circle cx="38" cy="19" r="7.2" fill="#E2E8F0" fillOpacity="0.92" />
            {/* Elevated upright shooting torso */}
            <path
              d="M29 29C29 26 32.5 24.5 38 24.5C43.5 24.5 47 26 47 29L45 49H31L29 29Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="1.6"
            />
            <path d="M33.5 24.5L38 30L42.5 24.5" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
            {/* Jump-shot legs */}
            <path d="M33 49L29 67M43 49L46 66" stroke="#CBD5E1" strokeWidth="5" strokeLinecap="round" />
            {/* Guide arm raised */}
            <path d="M30 29L27 16L36 12" stroke="#E2E8F0" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
            {/* Shooting arm high follow-through */}
            <path d="M46 28L52 16L48 9" stroke="#E2E8F0" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {/* Basketball released high */}
            <circle cx="58" cy="11" r="7" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.2" />
            <path d="M51 11H65M58 4V18" stroke="#431407" strokeWidth="1" />
          </g>
        )}

        {avatarType === 'SF_WING' && (
          <g>
            {/* Head (faceless) */}
            <circle cx="42" cy="17" r="7.4" fill="#E2E8F0" fillOpacity="0.92" />
            {/* Athletic forward-leaning wing jersey */}
            <path
              d="M29 28C30 25 34 23.5 40 24C46 24.5 49.5 27 49 30L44 49L29 48L29 28Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="1.6"
            />
            <path d="M35 24L39.5 30L44 24.5" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
            {/* Explosive stride legs */}
            <path d="M32 48L21 68M42 49L56 67" stroke="#CBD5E1" strokeWidth="5.4" strokeLinecap="round" />
            {/* Sweeping wing arms */}
            <path d="M29 29L18 35" stroke="#E2E8F0" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M48 29L58 22" stroke="#E2E8F0" strokeWidth="4.2" strokeLinecap="round" />
            {/* Basketball tucked on wing drive */}
            <circle cx="62" cy="20" r="7.2" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.2" />
            <path d="M54.8 20H69.2M62 12.8V27.2" stroke="#431407" strokeWidth="1" />
          </g>
        )}

        {avatarType === 'PF_FORWARD' && (
          <g>
            {/* Head (faceless) */}
            <circle cx="40" cy="16.5" r="7.8" fill="#E2E8F0" fillOpacity="0.92" />
            {/* Broad physical forward torso */}
            <path
              d="M24 28C24 24.5 30 23 40 23C50 23 56 24.5 56 28L51 50H29L24 28Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="1.8"
            />
            <path d="M33 23L40 31L47 23" stroke={accentColor} strokeWidth="1.7" strokeLinecap="round" />
            {/* Strong wide base legs */}
            <path d="M33 50L26 69M47 50L54 69" stroke="#CBD5E1" strokeWidth="6" strokeLinecap="round" />
            {/* Strong post arms holding ball */}
            <path d="M25 29L19 39L32 41" stroke="#E2E8F0" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M55 29L61 39L48 41" stroke="#E2E8F0" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
            {/* Basketball gripped tight at chest */}
            <circle cx="40" cy="40" r="7.8" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.2" />
            <path d="M32.2 40H47.8M40 32.2V47.8" stroke="#431407" strokeWidth="1" />
          </g>
        )}

        {avatarType === 'C_INTERIOR' && (
          <g>
            {/* Head (faceless) — tallest silhouette */}
            <circle cx="40" cy="13.5" r="7.2" fill="#E2E8F0" fillOpacity="0.92" />
            {/* Tall broad center jersey */}
            <path
              d="M25 24.5C25 21.5 31 20 40 20C49 20 55 21.5 55 24.5L51 49H29L25 24.5Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="1.8"
            />
            <path d="M34 20L40 27.5L46 20" stroke={accentColor} strokeWidth="1.7" strokeLinecap="round" />
            {/* Tall interior anchor legs */}
            <path d="M34 49L30 70M46 49L50 70" stroke="#CBD5E1" strokeWidth="6.2" strokeLinecap="round" />
            {/* High raised rim-protector / rebound arms */}
            <path d="M25 25L18 11" stroke="#E2E8F0" strokeWidth="4.8" strokeLinecap="round" />
            <path d="M55 25L62 11" stroke="#E2E8F0" strokeWidth="4.8" strokeLinecap="round" />
            {/* Basketball held high above rim */}
            <circle cx="40" cy="5.5" r="5" fill="#EA580C" stroke="#7C2D12" strokeWidth="1" />
          </g>
        )}
      </svg>
    );
  }
);

NbaPositionAvatar.displayName = 'NbaPositionAvatar';
