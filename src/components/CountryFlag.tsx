import React, { useEffect, useState } from 'react';
import { getCountryFlagUrl } from '../data/countryFlags';

interface CountryFlagProps {
  nationality: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
}

type FlagSpec =
  | { type: 'v3'; colors: [string, string, string]; emblem?: 'circle' | 'star' | 'crest'; emblemColor?: string }
  | { type: 'h3'; colors: [string, string, string]; emblem?: 'sun' | 'star' | 'crest' | 'eagle' | 'stripe'; emblemColor?: string }
  | { type: 'h2'; colors: [string, string] }
  | { type: 'brazil' }
  | { type: 'england' }
  | { type: 'scotland' }
  | { type: 'wales' }
  | { type: 'norway' }
  | { type: 'sweden' }
  | { type: 'denmark' }
  | { type: 'switzerland' }
  | { type: 'usa' }
  | { type: 'portugal' }
  | { type: 'spain' }
  | { type: 'japan' }
  | { type: 'korea' }
  | { type: 'morocco' }
  | { type: 'turkey' }
  | { type: 'greece' }
  | { type: 'uruguay' }
  | { type: 'colombia' }
  | { type: 'ecuador' }
  | { type: 'czech' }
  | { type: 'canada' }
  | { type: 'georgia' }
  | { type: 'croatia' }
  | { type: 'algeria' }
  | { type: 'bosnia' }
  | { type: 'kosovo' }
  | { type: 'nz' }
  | { type: 'congo' };

const FLAG_REGISTRY: Record<string, FlagSpec> = {
  Brazil: { type: 'brazil' },
  England: { type: 'england' },
  'Northern Ireland': { type: 'england' },
  Scotland: { type: 'scotland' },
  Wales: { type: 'wales' },
  France: { type: 'v3', colors: ['#002395', '#FFFFFF', '#ED2939'] },
  Italy: { type: 'v3', colors: ['#009246', '#FFFFFF', '#CE2B37'] },
  Belgium: { type: 'v3', colors: ['#111827', '#FACC15', '#EF4444'] },
  'Republic of Ireland': { type: 'v3', colors: ['#169B62', '#FFFFFF', '#FF883E'] },
  Ireland: { type: 'v3', colors: ['#169B62', '#FFFFFF', '#FF883E'] },
  "Côte d'Ivoire": { type: 'v3', colors: ['#F77F00', '#FFFFFF', '#009E60'] },
  'Ivory Coast': { type: 'v3', colors: ['#F77F00', '#FFFFFF', '#009E60'] },
  Nigeria: { type: 'v3', colors: ['#008751', '#FFFFFF', '#008751'] },
  Senegal: { type: 'v3', colors: ['#00853F', '#FDEF42', '#E31B23'], emblem: 'star', emblemColor: '#00853F' },
  Cameroon: { type: 'v3', colors: ['#007A5E', '#CE1126', '#FCD116'], emblem: 'star', emblemColor: '#FCD116' },
  Guinea: { type: 'v3', colors: ['#CE1126', '#FCD116', '#009460'] },
  Mali: { type: 'v3', colors: ['#14B53A', '#FCD116', '#CE1126'] },
  Romania: { type: 'v3', colors: ['#002B7F', '#FCD116', '#CE1126'] },
  Mexico: { type: 'v3', colors: ['#006847', '#FFFFFF', '#CE1126'], emblem: 'crest', emblemColor: '#8B5A2B' },
  Peru: { type: 'v3', colors: ['#D91023', '#FFFFFF', '#D91023'] },
  Argentina: { type: 'h3', colors: ['#74ACDF', '#FFFFFF', '#74ACDF'], emblem: 'sun', emblemColor: '#F59E0B' },
  Holland: { type: 'h3', colors: ['#AE1C28', '#FFFFFF', '#21468B'] },
  Netherlands: { type: 'h3', colors: ['#AE1C28', '#FFFFFF', '#21468B'] },
  Germany: { type: 'h3', colors: ['#111827', '#DD0000', '#FFCE00'] },
  Austria: { type: 'h3', colors: ['#ED2939', '#FFFFFF', '#ED2939'] },
  Hungary: { type: 'h3', colors: ['#CD2A3E', '#FFFFFF', '#436F4D'] },
  Russia: { type: 'h3', colors: ['#FFFFFF', '#0039A6', '#D52B1E'] },
  Serbia: { type: 'h3', colors: ['#C6363C', '#0C4076', '#FFFFFF'], emblem: 'crest', emblemColor: '#FACC15' },
  Slovenia: { type: 'h3', colors: ['#FFFFFF', '#005DA4', '#ED1C24'], emblem: 'crest', emblemColor: '#FFFFFF' },
  Slovakia: { type: 'h3', colors: ['#FFFFFF', '#0B4EA2', '#EE1C25'], emblem: 'crest', emblemColor: '#EE1C25' },
  Ghana: { type: 'h3', colors: ['#CF0921', '#FCD20F', '#006B3D'], emblem: 'star', emblemColor: '#111827' },
  Egypt: { type: 'h3', colors: ['#CE1126', '#FFFFFF', '#111827'], emblem: 'eagle', emblemColor: '#C09300' },
  Paraguay: { type: 'h3', colors: ['#D52B1E', '#FFFFFF', '#0038A8'], emblem: 'sun', emblemColor: '#F59E0B' },
  Armenia: { type: 'h3', colors: ['#D90012', '#0033A0', '#F2A800'] },
  Gabon: { type: 'h3', colors: ['#009E60', '#FCD116', '#3A75C4'] },
  Uzbekistan: { type: 'h3', colors: ['#0099B5', '#FFFFFF', '#1EB53A'] },
  Gambia: { type: 'h3', colors: ['#CE1126', '#0C1C8C', '#3A7728'] },
  'Burkina Faso': { type: 'h2', colors: ['#EF2B2D', '#009E49'] },
  Poland: { type: 'h2', colors: ['#FFFFFF', '#DC143C'] },
  Ukraine: { type: 'h2', colors: ['#005BBB', '#FFD500'] },
  Venezuela: { type: 'h3', colors: ['#FFCC00', '#00247D', '#CF142B'] },
  Bolivia: { type: 'h3', colors: ['#D52B1E', '#F9E300', '#007934'] },
  Bulgaria: { type: 'h3', colors: ['#FFFFFF', '#00966E', '#D62612'] },
  Luxembourg: { type: 'h3', colors: ['#EA141D', '#FFFFFF', '#51ADDA'] },
  Estonia: { type: 'h3', colors: ['#0072CE', '#111827', '#FFFFFF'] },
  Lithuania: { type: 'h3', colors: ['#FDB913', '#006A44', '#C1272D'] },
  Iran: { type: 'h3', colors: ['#239F40', '#FFFFFF', '#DA0000'] },
  Norway: { type: 'norway' },
  Sweden: { type: 'sweden' },
  Denmark: { type: 'denmark' },
  Finland: { type: 'sweden' },
  Iceland: { type: 'norway' },
  Switzerland: { type: 'switzerland' },
  'United States': { type: 'usa' },
  USA: { type: 'usa' },
  Portugal: { type: 'portugal' },
  Spain: { type: 'spain' },
  Japan: { type: 'japan' },
  'Korea Republic': { type: 'korea' },
  'South Korea': { type: 'korea' },
  Morocco: { type: 'morocco' },
  Turkey: { type: 'turkey' },
  Türkiye: { type: 'turkey' },
  Tunisia: { type: 'turkey' },
  Greece: { type: 'greece' },
  Uruguay: { type: 'uruguay' },
  Colombia: { type: 'colombia' },
  Ecuador: { type: 'ecuador' },
  'Czech Republic': { type: 'czech' },
  Czechia: { type: 'czech' },
  Canada: { type: 'canada' },
  Georgia: { type: 'georgia' },
  Croatia: { type: 'croatia' },
  Algeria: { type: 'algeria' },
  'Bosnia and Herzegovina': { type: 'bosnia' },
  'Bosnia Herzegovina': { type: 'bosnia' },
  Kosovo: { type: 'kosovo' },
  'New Zealand': { type: 'nz' },
  Australia: { type: 'nz' },
  'Congo DR': { type: 'congo' },
  'DR Congo': { type: 'congo' },
  Mozambique: { type: 'h3', colors: ['#007168', '#111827', '#FCE100'] },
  Chile: { type: 'czech' },
  'West Indies': { type: 'h3', colors: ['#7B0041', '#7B0041', '#7B0041'], emblem: 'sun', emblemColor: '#F5C542' },
};

function getFallbackPalette(name: string): [string, string, string] {
  const palettes: [string, string, string][] = [
    ['#1D4ED8', '#FFFFFF', '#DC2626'],
    ['#047857', '#FACC15', '#DC2626'],
    ['#0F766E', '#FFFFFF', '#0284C7'],
    ['#B91C1C', '#F8FAFC', '#1E3A8A'],
    ['#15803D', '#FFFFFF', '#15803D'],
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % 997;
  }
  return palettes[hash % palettes.length];
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  nationality,
  size = 'md',
  className = '',
  loading = 'lazy',
  decoding = 'async',
}) => {
  const flagUrl = getCountryFlagUrl(nationality);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [flagUrl]);

  const spec = FLAG_REGISTRY[nationality];
  const dimensions =
    size === 'xs'
      ? 'w-4 h-2.5'
      : size === 'sm'
      ? 'w-5 h-3.5'
      : 'w-7 h-[18px]';

  const renderSvgBody = () => {
    if (!spec) {
      const [c1, c2, c3] = getFallbackPalette(nationality);
      return (
        <>
          <rect x="0" y="0" width="30" height="6.67" fill={c1} />
          <rect x="0" y="6.67" width="30" height="6.67" fill={c2} />
          <rect x="0" y="13.34" width="30" height="6.67" fill={c3} />
        </>
      );
    }

    switch (spec.type) {
      case 'v3':
        return (
          <>
            <rect x="0" y="0" width="10" height="20" fill={spec.colors[0]} />
            <rect x="10" y="0" width="10" height="20" fill={spec.colors[1]} />
            <rect x="20" y="0" width="10" height="20" fill={spec.colors[2]} />
            {spec.emblem === 'star' && (
              <polygon
                points="15,6.5 16.1,9.3 19,9.3 16.6,11 17.5,13.8 15,12.1 12.5,13.8 13.4,11 11,9.3 13.9,9.3"
                fill={spec.emblemColor ?? '#111'}
              />
            )}
            {spec.emblem === 'crest' && (
              <circle cx="15" cy="10" r="2.6" fill={spec.emblemColor ?? '#8B5A2B'} />
            )}
          </>
        );
      case 'h3':
        return (
          <>
            <rect x="0" y="0" width="30" height="6.7" fill={spec.colors[0]} />
            <rect x="0" y="6.7" width="30" height="6.6" fill={spec.colors[1]} />
            <rect x="0" y="13.3" width="30" height="6.7" fill={spec.colors[2]} />
            {spec.emblem === 'sun' && (
              <circle cx="15" cy="10" r="2.2" fill={spec.emblemColor ?? '#F59E0B'} />
            )}
            {spec.emblem === 'star' && (
              <polygon
                points="15,7 15.9,9.2 18.2,9.2 16.3,10.6 17,12.8 15,11.4 13,12.8 13.7,10.6 11.8,9.2 14.1,9.2"
                fill={spec.emblemColor ?? '#111'}
              />
            )}
            {(spec.emblem === 'crest' || spec.emblem === 'eagle') && (
              <rect
                x="13.2"
                y="7.8"
                width="3.6"
                height="4.4"
                rx="0.8"
                fill={spec.emblemColor ?? '#C09300'}
              />
            )}
          </>
        );
      case 'h2':
        return (
          <>
            <rect x="0" y="0" width="30" height="10" fill={spec.colors[0]} />
            <rect x="0" y="10" width="30" height="10" fill={spec.colors[1]} />
          </>
        );
      case 'brazil':
        return (
          <>
            <rect width="30" height="20" fill="#009C3B" />
            <polygon points="15,2.5 27,10 15,17.5 3,10" fill="#FFDF00" />
            <circle cx="15" cy="10" r="4.2" fill="#002776" />
            <path d="M11.2 9.4 Q15 8.1 18.8 10.6" stroke="#FFFFFF" strokeWidth="1" fill="none" />
          </>
        );
      case 'england':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            <rect x="12.5" y="0" width="5" height="20" fill="#CE1124" />
            <rect x="0" y="7.5" width="30" height="5" fill="#CE1124" />
          </>
        );
      case 'scotland':
        return (
          <>
            <rect width="30" height="20" fill="#005EB8" />
            <line x1="0" y1="0" x2="30" y2="20" stroke="#FFFFFF" strokeWidth="3.8" />
            <line x1="30" y1="0" x2="0" y2="20" stroke="#FFFFFF" strokeWidth="3.8" />
          </>
        );
      case 'wales':
        return (
          <>
            <rect x="0" y="0" width="30" height="10" fill="#FFFFFF" />
            <rect x="0" y="10" width="30" height="10" fill="#00AB39" />
            <path d="M9 14 L13 7 L18 9 L21 6 L20 14 Z" fill="#D30731" />
          </>
        );
      case 'norway':
        return (
          <>
            <rect width="30" height="20" fill="#BA0C2F" />
            <rect x="8" y="0" width="6" height="20" fill="#FFFFFF" />
            <rect x="0" y="7" width="30" height="6" fill="#FFFFFF" />
            <rect x="9.5" y="0" width="3" height="20" fill="#00205B" />
            <rect x="0" y="8.5" width="30" height="3" fill="#00205B" />
          </>
        );
      case 'sweden':
        return (
          <>
            <rect width="30" height="20" fill="#006AA7" />
            <rect x="8.5" y="0" width="4.2" height="20" fill="#FECC02" />
            <rect x="0" y="8" width="30" height="4.2" fill="#FECC02" />
          </>
        );
      case 'denmark':
        return (
          <>
            <rect width="30" height="20" fill="#C60C30" />
            <rect x="8.5" y="0" width="3.8" height="20" fill="#FFFFFF" />
            <rect x="0" y="8.1" width="30" height="3.8" fill="#FFFFFF" />
          </>
        );
      case 'switzerland':
        return (
          <>
            <rect width="30" height="20" fill="#D52B1E" />
            <rect x="13" y="4" width="4" height="12" fill="#FFFFFF" />
            <rect x="9" y="8" width="12" height="4" fill="#FFFFFF" />
          </>
        );
      case 'usa':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            {[0, 3.1, 6.2, 9.3, 12.4, 15.5, 18.4].map((y) => (
              <rect key={y} x="0" y={y} width="30" height="1.6" fill="#B22234" />
            ))}
            <rect x="0" y="0" width="13" height="10.8" fill="#3C3B6E" />
            <circle cx="3.5" cy="3.2" r="0.9" fill="#FFF" />
            <circle cx="7" cy="3.2" r="0.9" fill="#FFF" />
            <circle cx="10.2" cy="3.2" r="0.9" fill="#FFF" />
            <circle cx="5.2" cy="6.2" r="0.9" fill="#FFF" />
            <circle cx="8.6" cy="6.2" r="0.9" fill="#FFF" />
            <circle cx="3.5" cy="8.8" r="0.9" fill="#FFF" />
            <circle cx="7" cy="8.8" r="0.9" fill="#FFF" />
            <circle cx="10.2" cy="8.8" r="0.9" fill="#FFF" />
          </>
        );
      case 'portugal':
        return (
          <>
            <rect x="0" y="0" width="12" height="20" fill="#046A38" />
            <rect x="12" y="0" width="18" height="20" fill="#DA291C" />
            <circle cx="12" cy="10" r="3.8" fill="#FFE900" />
            <rect x="10.4" y="8.2" width="3.2" height="3.6" rx="0.6" fill="#DA291C" />
          </>
        );
      case 'spain':
        return (
          <>
            <rect x="0" y="0" width="30" height="5" fill="#AA151B" />
            <rect x="0" y="5" width="30" height="10" fill="#F1BF00" />
            <rect x="0" y="15" width="30" height="5" fill="#AA151B" />
            <rect x="7" y="7.2" width="4" height="5.4" rx="0.8" fill="#AA151B" />
          </>
        );
      case 'japan':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            <circle cx="15" cy="10" r="5.5" fill="#BC002D" />
          </>
        );
      case 'korea':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            <circle cx="15" cy="10" r="4.6" fill="#0047A0" />
            <path d="M10.4 10 A4.6 4.6 0 0 1 19.6 10 Q17.3 12 15 10 Q12.7 8 10.4 10 Z" fill="#CD2E3A" />
          </>
        );
      case 'morocco':
        return (
          <>
            <rect width="30" height="20" fill="#C1272D" />
            <polygon
              points="15,5.2 16.5,9.3 20.8,9.3 17.3,11.8 18.6,15.8 15,13.4 11.4,15.8 12.7,11.8 9.2,9.3 13.5,9.3"
              fill="none"
              stroke="#006233"
              strokeWidth="1.4"
            />
          </>
        );
      case 'turkey':
        return (
          <>
            <rect width="30" height="20" fill="#E30A17" />
            <circle cx="12.5" cy="10" r="4.6" fill="#FFFFFF" />
            <circle cx="14" cy="10" r="3.7" fill="#E30A17" />
            <circle cx="18.2" cy="10" r="1.4" fill="#FFFFFF" />
          </>
        );
      case 'greece':
        return (
          <>
            <rect width="30" height="20" fill="#0D5EAF" />
            {[2.2, 6.6, 11, 15.4].map((y) => (
              <rect key={y} x="0" y={y} width="30" height="2.2" fill="#FFFFFF" />
            ))}
            <rect x="0" y="0" width="11" height="11" fill="#0D5EAF" />
            <rect x="4.4" y="0" width="2.2" height="11" fill="#FFFFFF" />
            <rect x="0" y="4.4" width="11" height="2.2" fill="#FFFFFF" />
          </>
        );
      case 'uruguay':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            {[2.3, 6.9, 11.5, 16.1].map((y) => (
              <rect key={y} x="0" y={y} width="30" height="2.3" fill="#0038A8" />
            ))}
            <rect x="0" y="0" width="11" height="11" fill="#FFFFFF" />
            <circle cx="5.5" cy="5.5" r="3" fill="#FCD116" />
          </>
        );
      case 'colombia':
        return (
          <>
            <rect x="0" y="0" width="30" height="10" fill="#FCD116" />
            <rect x="0" y="10" width="30" height="5" fill="#003893" />
            <rect x="0" y="15" width="30" height="5" fill="#CE1126" />
          </>
        );
      case 'ecuador':
        return (
          <>
            <rect x="0" y="0" width="30" height="10" fill="#FFD100" />
            <rect x="0" y="10" width="30" height="5" fill="#0033A0" />
            <rect x="0" y="15" width="30" height="5" fill="#EF3340" />
            <circle cx="15" cy="10" r="2.2" fill="#78350F" />
          </>
        );
      case 'czech':
        return (
          <>
            <rect x="0" y="0" width="30" height="10" fill="#FFFFFF" />
            <rect x="0" y="10" width="30" height="10" fill="#D7141A" />
            <polygon points="0,0 14,10 0,20" fill="#11457E" />
          </>
        );
      case 'canada':
        return (
          <>
            <rect x="0" y="0" width="8" height="20" fill="#D80621" />
            <rect x="8" y="0" width="14" height="20" fill="#FFFFFF" />
            <rect x="22" y="0" width="8" height="20" fill="#D80621" />
            <polygon points="15,5 17,9.5 20,9.5 17.5,12 18.2,15 15,13.5 11.8,15 12.5,12 10,9.5 13,9.5" fill="#D80621" />
          </>
        );
      case 'georgia':
        return (
          <>
            <rect width="30" height="20" fill="#FFFFFF" />
            <rect x="13" y="0" width="4" height="20" fill="#FF0000" />
            <rect x="0" y="8" width="30" height="4" fill="#FF0000" />
            <rect x="5" y="3" width="2.5" height="2.5" fill="#FF0000" />
            <rect x="22.5" y="3" width="2.5" height="2.5" fill="#FF0000" />
            <rect x="5" y="14.5" width="2.5" height="2.5" fill="#FF0000" />
            <rect x="22.5" y="14.5" width="2.5" height="2.5" fill="#FF0000" />
          </>
        );
      case 'croatia':
        return (
          <>
            <rect x="0" y="0" width="30" height="6.7" fill="#FF0000" />
            <rect x="0" y="6.7" width="30" height="6.6" fill="#FFFFFF" />
            <rect x="0" y="13.3" width="30" height="6.7" fill="#171796" />
            <rect x="12.5" y="6.2" width="5" height="7.6" rx="1" fill="#FF0000" stroke="#FFFFFF" strokeWidth="0.6" />
          </>
        );
      case 'algeria':
        return (
          <>
            <rect x="0" y="0" width="15" height="20" fill="#006233" />
            <rect x="15" y="0" width="15" height="20" fill="#FFFFFF" />
            <circle cx="15" cy="10" r="3.6" fill="#D21034" />
            <circle cx="16.4" cy="10" r="2.8" fill="#FFFFFF" />
          </>
        );
      case 'bosnia':
        return (
          <>
            <rect width="30" height="20" fill="#002395" />
            <polygon points="7,0 24,0 24,20" fill="#FECB00" />
          </>
        );
      case 'kosovo':
        return (
          <>
            <rect width="30" height="20" fill="#244AA5" />
            <polygon points="15,6 19,10 15,15 11,10" fill="#D0A650" />
          </>
        );
      case 'nz':
        return (
          <>
            <rect width="30" height="20" fill="#00247D" />
            <rect x="0" y="0" width="13" height="10" fill="#012169" />
            <rect x="5.5" y="0" width="2" height="10" fill="#FFFFFF" />
            <rect x="0" y="4" width="13" height="2" fill="#FFFFFF" />
            <rect x="6" y="0" width="1" height="10" fill="#C8102E" />
            <rect x="0" y="4.5" width="13" height="1" fill="#C8102E" />
            <circle cx="22" cy="6" r="1.1" fill="#EF4444" />
            <circle cx="25" cy="10" r="1.1" fill="#EF4444" />
            <circle cx="22" cy="15" r="1.2" fill="#EF4444" />
            <circle cx="19" cy="10" r="1.1" fill="#EF4444" />
          </>
        );
      case 'congo':
        return (
          <>
            <rect width="30" height="20" fill="#007FFF" />
            <line x1="0" y1="20" x2="30" y2="0" stroke="#F7D618" strokeWidth="6" />
            <line x1="0" y1="20" x2="30" y2="0" stroke="#CE1021" strokeWidth="3.6" />
          </>
        );
    }
  };

  return (
    <span
      className={`inline-flex shrink-0 overflow-hidden rounded-[2px] shadow-[0_1px_3px_rgba(0,0,0,0.45)] ring-1 ring-black/25 ${dimensions} ${className}`}
      title={nationality}
      aria-label={`${nationality} flag`}
    >
      {flagUrl && !imgFailed ? (
        <img
          src={flagUrl}
          alt={`${nationality} flag`}
          referrerPolicy="no-referrer"
          loading={loading}
          decoding={decoding}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block"
        />
      ) : (
        <svg viewBox="0 0 30 20" className="w-full h-full block" preserveAspectRatio="none">
          {renderSvgBody()}
        </svg>
      )}
    </span>
  );
};
