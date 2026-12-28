import React from 'react';
import type { CardKit } from '../data/showcaseCards';

const BODY: Record<CardKit['shape'], string> = {
  basketball:
    'M 66 60 L 86 60 Q 91 100 110 102 Q 129 100 134 60 L 154 60 Q 150 104 178 122 L 172 188 H 48 L 42 122 Q 70 104 66 60 Z',
  football:
    'M 82 68 Q 110 80 138 68 L 168 66 Q 196 70 207 100 L 212 146 L 174 154 L 165 128 L 168 188 H 52 L 55 128 L 46 154 L 8 146 L 13 100 Q 24 70 52 66 Z',
};

interface KitJerseyProps {
  shape: CardKit['shape'];
  uid: string;
  /** Paint for the cloth, such as a gradient reference. */
  cloth: string;
  trim: string;
  piping: string;
  neck: string;
}

/** Basketball singlet or shoulder-padded football jersey, drawn where a soccer card draws its shirt. */
export const KitJersey: React.FC<KitJerseyProps> = ({ shape, uid, cloth, trim, piping, neck }) => {
  const body = BODY[shape];
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <>
      <defs>
        <clipPath id={`kit-body-${uid}`}>
          <path d={body} />
        </clipPath>
        <linearGradient id={`kit-depth-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.36" />
          <stop offset="0.26" stopColor="#000" stopOpacity="0.03" />
          <stop offset="0.46" stopColor="#FFF" stopOpacity="0.16" />
          <stop offset="0.76" stopColor="#000" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </linearGradient>
      </defs>
      <g transform="translate(0 5)" stroke="#000" strokeLinejoin="round" opacity="0.13">
        {[0, 4, 8].map((width) => (
          <path key={width} d={body} strokeWidth={width} />
        ))}
      </g>

      {shape === 'basketball' ? (
        <>
          <path d="M 84 60 H 136 L 128 98 H 92 Z" fill={neck} />
          <path d={body} fill={cloth} />
          <g clipPath={`url(#kit-body-${uid})`}>
            <path d="M 40 118 L 60 124 Q 66 156 62 190 H 40 Z M 180 118 L 160 124 Q 154 156 158 190 H 180 Z" fill={trim} />
            <path d="M 60 124 Q 66 156 62 190 M 160 124 Q 154 156 158 190" {...line} stroke={piping} strokeWidth="1.8" />
            <rect x="40" y="58" width="140" height="132" fill={`url(#kit-depth-${uid})`} />
            <path d="M 66 60 Q 70 104 42 122 M 154 60 Q 150 104 178 122" {...line} stroke={trim} strokeWidth="11" />
            <path d="M 72 60 Q 77 104 46 128 M 148 60 Q 143 104 174 128" {...line} stroke={piping} strokeWidth="1.5" />
          </g>
          <path d="M 86 60 Q 91 100 110 102 Q 129 100 134 60" {...line} stroke={trim} strokeWidth="6.5" />
          <path d="M 82.5 60 Q 87 104 110 106 Q 133 104 137.5 60" {...line} stroke={piping} strokeWidth="1.4" />
        </>
      ) : (
        <>
          <path d="M 82 68 Q 110 58 138 68 L 110 98 Z" fill={neck} />
          <path d={body} fill={cloth} />
          <g clipPath={`url(#kit-body-${uid})`}>
            {/* Shoulder pads under the cloth */}
            <path d="M 13 104 Q 36 74 76 82 Q 62 102 55 130 Z M 207 104 Q 184 74 144 82 Q 158 102 165 130 Z" fill="#FFF" opacity="0.13" />
            <path d="M 76 82 Q 62 102 55 130 M 144 82 Q 158 102 165 130" {...line} stroke="#000" strokeOpacity="0.34" strokeWidth="2" />
            {/* Sleeve stripes */}
            <g {...line} strokeLinecap="butt">
              <path d="M 8 124 L 56 134 M 212 124 L 164 134" stroke={trim} strokeWidth="13" />
              <path d="M 8 124 L 56 134 M 212 124 L 164 134" stroke={piping} strokeWidth="4" />
            </g>
            <path d="M 48 188 L 55 130 L 66 188 Z M 172 188 L 165 130 L 154 188 Z" fill={trim} opacity="0.7" />
            <rect x="6" y="60" width="208" height="130" fill={`url(#kit-depth-${uid})`} />
          </g>
          <path d="M 81 67 Q 95 86 110 95 Q 125 86 139 67" {...line} stroke={trim} strokeWidth="7" />
          <path d="M 85 67 Q 97 83 110 91 Q 123 83 135 67" {...line} stroke={piping} strokeWidth="1.4" />
        </>
      )}
      <path d={body} {...line} stroke="#000" strokeOpacity="0.4" strokeWidth="1.2" />
    </>
  );
};
