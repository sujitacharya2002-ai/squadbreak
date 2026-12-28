import React from 'react';
import type { Nfl11AvatarType } from '../../types/nfl11';

interface NflPositionAvatarProps {
  avatarType: Nfl11AvatarType;
  accentColor: string;
  jerseyColor: string;
  className?: string;
}

/**
 * Nine distinct faceless vector American football position silhouettes.
 * Helmets, facemasks, shoulder pads, jerseys, and dynamic poses — zero real faces or NFL logos.
 */
export const NflPositionAvatar: React.FC<NflPositionAvatarProps> = React.memo(
  ({ avatarType, accentColor, jerseyColor, className = 'w-12 h-12' }) => {
    const helmetShell = '#1E293B';
    const helmetHighlight = '#334155';
    const visorFill = '#020617';
    const leather = '#7C3F1C';
    const lace = '#F8FAFC';

    return (
      <svg
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`nfl-glow-${avatarType}`} cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="40" cy="40" r="34" fill={`url(#nfl-glow-${avatarType})`} />

        {/* Subtle ground shadow */}
        <ellipse cx="40" cy="70" rx="20" ry="3.5" fill="#000000" fillOpacity="0.35" />

        {avatarType === 'QB_PASSER' && (
          <g>
            {/* Torso & wide shoulder pads */}
            <path
              d="M23 44C23 36 30 33 40 33C50 33 55 37 55 44L52 67H28L23 44Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2"
            />
            <path d="M27 36L20 44" stroke={accentColor} strokeWidth="6" strokeLinecap="round" />
            {/* Passing arm raised high */}
            <path d="M51 37L62 24L67 27" stroke={accentColor} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* Shoulder pads */}
            <path d="M22 39C26 32 52 32 56 39" stroke={lace} strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.55" />
            {/* Football cocked behind ear */}
            <ellipse cx="67" cy="21" rx="7" ry="4.5" transform="rotate(-24 67 21)" fill={leather} stroke={accentColor} strokeWidth="1" />
            <path d="M64 20L70 21.5" stroke={lace} strokeWidth="1.2" strokeLinecap="round" />
            {/* Faceless Helmet */}
            <circle cx="40" cy="21" r="10.5" fill={helmetShell} stroke={accentColor} strokeWidth="1.8" />
            <path d="M31 19C35 12 46 12 50 19" fill={helmetHighlight} />
            <path d="M38 22H49C49.5 26 46.5 29 41 29H37" fill={visorFill} stroke="#94A3B8" strokeWidth="1.4" />
            <path d="M40 25H49M42 28H48" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M34 11.5C38 10.5 42 10.5 46 11.5" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
            {/* Jersey chest stripe */}
            <path d="M34 45H46M36 52H44" stroke={lace} strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.7" />
          </g>
        )}

        {avatarType === 'RB_RUNNER' && (
          <g>
            {/* Leaning forward torso */}
            <path
              d="M25 41C28 33 36 31 46 34C54 36 57 42 54 49L46 67H27L25 41Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2"
            />
            {/* Stiff arm out front */}
            <path d="M52 40L67 36" stroke={accentColor} strokeWidth="5.5" strokeLinecap="round" />
            {/* Tucking arm */}
            <path d="M27 42L21 53L32 52" stroke={accentColor} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            {/* Football tucked tight */}
            <ellipse cx="32" cy="50" rx="8" ry="4.8" transform="rotate(-12 32 50)" fill={leather} stroke={lace} strokeWidth="0.9" />
            <path d="M29 50L35 49" stroke={lace} strokeWidth="1.2" strokeLinecap="round" />
            {/* Motion speed lines */}
            <path d="M8 38H18M6 47H15M10 56H17" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.6" />
            {/* Helmet leaning */}
            <circle cx="46" cy="22" r="10.2" fill={helmetShell} stroke={accentColor} strokeWidth="1.8" />
            <path d="M38 19C42 13 51 13 55 20" fill={helmetHighlight} />
            <path d="M44 23H55.5C55.5 27 52 29.5 47 29.5H43" fill={visorFill} stroke="#CBD5E1" strokeWidth="1.3" />
            <path d="M45 26H55" stroke="#E2E8F0" strokeWidth="1.2" />
            <path d="M41 12.5C45 11.5 49 11.5 52 13" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {avatarType === 'WR_RECEIVER' && (
          <g>
            {/* Athletic stretched body */}
            <path
              d="M27 46C27 38 33 34 41 34C49 34 53 38 51 46L48 67H30L27 46Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2"
            />
            {/* Both arms reaching skyward for catch */}
            <path d="M31 38L19 20" stroke={accentColor} strokeWidth="4.8" strokeLinecap="round" />
            <path d="M49 38L58 17" stroke={accentColor} strokeWidth="4.8" strokeLinecap="round" />
            {/* Ball soaring into hands */}
            <ellipse cx="40" cy="8" rx="8" ry="4.5" transform="rotate(-15 40 8)" fill={leather} stroke={accentColor} strokeWidth="1" />
            <path d="M37 8L43 7" stroke={lace} strokeWidth="1.2" strokeLinecap="round" />
            {/* Helmet looking up */}
            <circle cx="40" cy="24" r="9.5" fill={helmetShell} stroke={accentColor} strokeWidth="1.8" />
            <path d="M33 21C37 15 45 15 48 21" fill={helmetHighlight} />
            <path d="M34 22H46C46 25.5 43.5 27.5 40 27.5C36.5 27.5 34 25.5 34 22Z" fill={visorFill} stroke="#CBD5E1" strokeWidth="1.2" />
            {/* Slimmer speed stripes */}
            <path d="M36 44V58M44 44V58" stroke={lace} strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.65" />
          </g>
        )}

        {avatarType === 'TE_POWER' && (
          <g>
            {/* Broad heavyweight shoulders */}
            <path
              d="M19 42C19 33 28 30 40 30C52 30 61 33 61 42L56 67H24L19 42Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2.2"
            />
            <path d="M21 38C28 29 52 29 59 38" stroke={lace} strokeWidth="3.2" strokeLinecap="round" strokeOpacity="0.5" />
            {/* Heavy arms catching across chest */}
            <path d="M20 42L14 50L28 53" stroke={accentColor} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M60 42L66 50L52 53" stroke={accentColor} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            {/* Ball locked in front */}
            <ellipse cx="40" cy="52" rx="9" ry="5" fill={leather} stroke={accentColor} strokeWidth="1.1" />
            <path d="M36 52H44" stroke={lace} strokeWidth="1.3" strokeLinecap="round" />
            {/* Large rugged helmet */}
            <circle cx="40" cy="20" r="10.8" fill={helmetShell} stroke={accentColor} strokeWidth="1.9" />
            <path d="M31 18C36 11 45 11 49 18" fill={helmetHighlight} />
            <path d="M33 21H47C47 26 44 29 40 29C36 29 33 26 33 21Z" fill={visorFill} stroke="#E2E8F0" strokeWidth="1.5" />
            <path d="M33 24H47M35 27H45" stroke="#CBD5E1" strokeWidth="1.2" />
          </g>
        )}

        {avatarType === 'DL_RUSHER' && (
          <g>
            {/* Three-point stance / low powerful rush */}
            <path
              d="M17 44C20 33 29 30 42 32C53 33 61 39 62 49L53 67H25L17 44Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2.3"
            />
            {/* Massive shoulder pads */}
            <path d="M18 39C25 29 53 29 61 40" stroke={accentColor} strokeWidth="4.5" strokeLinecap="round" strokeOpacity="0.65" />
            {/* Heavy bull-rush arms pushing forward */}
            <path d="M21 44L10 58" stroke={accentColor} strokeWidth="6.5" strokeLinecap="round" />
            <path d="M58 43L69 34" stroke={accentColor} strokeWidth="6.5" strokeLinecap="round" />
            {/* Big armored facemask */}
            <circle cx="41" cy="22" r="11" fill={helmetShell} stroke={accentColor} strokeWidth="2" />
            <path d="M32 23H50C50 28 46.5 31 41 31C35.5 31 32 28 32 23Z" fill={visorFill} stroke="#E2E8F0" strokeWidth="1.6" />
            <path d="M32 25.5H50M34 28.5H48M38 22V30M44 22V30" stroke="#94A3B8" strokeWidth="1.3" />
            {/* Impact chevron */}
            <path d="M62 24L70 22L66 29" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {avatarType === 'LB_DEFENDER' && (
          <g>
            {/* Square menacing tackler silhouette */}
            <path
              d="M20 42C22 33 30 30 40 30C50 30 58 33 60 42L56 67H24L20 42Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2.2"
            />
            {/* Ready-to-tackle flared arms */}
            <path d="M22 41L10 49L14 59" stroke={accentColor} strokeWidth="5.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M58 41L70 49L66 59" stroke={accentColor} strokeWidth="5.8" strokeLinecap="round" strokeLinejoin="round" />
            {/* Bold neck roll / pads */}
            <path d="M29 31C33 35 47 35 51 31" stroke={lace} strokeWidth="3.5" strokeLinecap="round" strokeOpacity="0.65" />
            {/* Visor + heavy grille */}
            <circle cx="40" cy="20" r="10.5" fill={helmetShell} stroke={accentColor} strokeWidth="2" />
            <path d="M32 20H48C48 25.5 45 28.5 40 28.5C35 28.5 32 25.5 32 20Z" fill={visorFill} stroke="#F8FAFC" strokeWidth="1.5" />
            <path d="M33 23H47M35 26H45" stroke={accentColor} strokeWidth="1.3" />
            <path d="M35 45H45M35 51H45M37 57H43" stroke={lace} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.7" />
          </g>
        )}

        {avatarType === 'CB_CORNER' && (
          <g>
            {/* Agile low backpedal stance */}
            <path
              d="M27 42C28 34 33 32 41 32C48 32 52 35 52 43L48 67H30L27 42Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2"
            />
            {/* Swatting hand breaking up pass */}
            <path d="M50 38L66 20" stroke={accentColor} strokeWidth="4.8" strokeLinecap="round" />
            <path d="M28 40L15 36" stroke={accentColor} strokeWidth="4.8" strokeLinecap="round" />
            {/* Deflection sparks */}
            <path d="M68 12L66 17M74 19L69 20M63 14L65 18" stroke={lace} strokeWidth="1.6" strokeLinecap="round" />
            {/* Sleek mirrored-visor helmet */}
            <circle cx="40" cy="21" r="9.6" fill={helmetShell} stroke={accentColor} strokeWidth="1.8" />
            <path d="M33 21H48C48 25 45 27.5 40.5 27.5C36 27.5 33 25 33 21Z" fill={accentColor} fillOpacity="0.7" stroke={lace} strokeWidth="1.2" />
            <path d="M36 11.5C39 10.5 42 10.5 45 11.5" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {avatarType === 'S_SAFETY' && (
          <g>
            {/* Centered roving deep-field silhouette */}
            <path
              d="M24 42C25 34 32 31 40 31C48 31 55 34 56 42L52 67H28L24 42Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="2"
            />
            {/* Wide coverage arms */}
            <path d="M25 40L11 32" stroke={accentColor} strokeWidth="5" strokeLinecap="round" />
            <path d="M55 40L69 32" stroke={accentColor} strokeWidth="5" strokeLinecap="round" />
            {/* Radar arc above head signifying deep zone */}
            <path d="M24 12C31 5 49 5 56 12" stroke={accentColor} strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" strokeOpacity="0.8" />
            {/* Helmet */}
            <circle cx="40" cy="21" r="9.8" fill={helmetShell} stroke={accentColor} strokeWidth="1.8" />
            <path d="M33 20H47C47 24.5 44 27 40 27C36 27 33 24.5 33 20Z" fill={visorFill} stroke="#CBD5E1" strokeWidth="1.3" />
            {/* Shield emblem on chest */}
            <path d="M40 42L46 45V51C46 55 43.2 57.5 40 59C36.8 57.5 34 55 34 51V45L40 42Z" fill={accentColor} fillOpacity="0.35" stroke={lace} strokeWidth="1.4" />
          </g>
        )}

        {avatarType === 'K_KICKER' && (
          <g>
            {/* Goalpost faintly framed behind */}
            <path
              d="M60 12V34M74 12V34M60 34H74M67 34V47"
              stroke={accentColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeOpacity="0.45"
            />
            {/* Lean torso */}
            <path
              d="M27 39C28 32 34 30 40 31C46 32 49 36 47 43L42 58H30L27 39Z"
              fill={jerseyColor}
              stroke={accentColor}
              strokeWidth="1.9"
            />
            {/* Swinging kicking leg */}
            <path d="M37 56L54 62L60 54" stroke={accentColor} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Planted leg */}
            <path d="M32 56L26 68" stroke={lace} strokeWidth="4.6" strokeLinecap="round" strokeOpacity="0.7" />
            {/* Balance arms */}
            <path d="M27 38L16 33" stroke={accentColor} strokeWidth="4.2" strokeLinecap="round" />
            <path d="M46 39L54 34" stroke={accentColor} strokeWidth="4.2" strokeLinecap="round" />
            {/* Ball launching off tee */}
            <ellipse cx="63" cy="48" rx="6.5" ry="4" transform="rotate(-38 63 48)" fill={leather} stroke={lace} strokeWidth="0.9" />
            <path d="M60 49L65 46" stroke={lace} strokeWidth="1.1" strokeLinecap="round" />
            {/* Lighter single-bar kicker helmet */}
            <circle cx="38" cy="21" r="9.2" fill={helmetShell} stroke={accentColor} strokeWidth="1.7" />
            <path d="M36 22H46.5" stroke="#E2E8F0" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M38 25H45.5" stroke="#94A3B8" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}
      </svg>
    );
  }
);
