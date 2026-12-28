import React from 'react';
import type { CricketRole } from '../data/cricketConfig';

interface FigureColors {
  /** Bright outline around the dark player. */
  rim: string;
  /** Thin inner lines: helmet grille, collar, sleeves. */
  line: string;
  /** Bat, gloves, ball and stumps, light to dark. */
  kit: [string, string];
}

/** Where each drawing sits on the card. The bottom of the drawing rests on the name panel. */
const PLACEMENT: Record<CricketRole, { x: number; scale: number; base: number }> = {
  BAT: { x: -45, scale: 0.325, base: 463 },
  ALL: { x: -28, scale: 0.315, base: 420 },
  BOWL: { x: -58, scale: 0.35, base: 395 },
  WK: { x: -31, scale: 0.3, base: 430 },
};

const INK = '#0B0705';

const Stumps: React.FC<{ x: number; top: number; base: number; width: number; kit: string }> = ({ x, top, base, width, kit }) => {
  const post = width * 0.2;
  return (
    <g fill={kit} stroke={INK} strokeWidth="4" strokeLinejoin="round">
      {[0, 0.4, 0.8].map((at) => (
        <rect key={at} x={x + width * at} y={top + 8} width={post} height={base - top} />
      ))}
      <rect x={x - 4} y={top} width={width + 8} height="13" rx="5" />
    </g>
  );
};

/** Dark player figure for a cricket role, drawn in the card's 220 x 308 space. */
export const CricketRoleFigure: React.FC<{ role: CricketRole; bottom: number; colors: FigureColors; uid: string }> = ({
  role,
  bottom,
  colors,
  uid,
}) => {
  const { x, scale, base } = PLACEMENT[role];
  const kit = `url(#kit-${uid})`;
  const body = { fill: INK, stroke: colors.rim, strokeWidth: 6, strokeLinejoin: 'round' as const };
  const detail = {
    fill: 'none',
    stroke: colors.line,
    strokeWidth: 4.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const gear = { fill: kit, stroke: INK, strokeWidth: 6, strokeLinejoin: 'round' as const };

  return (
    <g transform={`translate(${x} ${bottom - base * scale}) scale(${scale})`}>
      <defs>
        <linearGradient id={`kit-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.5" stopColor={colors.kit[0]} />
          <stop offset="1" stopColor={colors.kit[1]} />
        </linearGradient>
      </defs>

      {role === 'BAT' && (
        <>
          <path {...body} d="M 222 480 C 242 410 258 350 280 322 C 302 290 340 276 368 262 L 480 288 C 512 296 536 312 546 342 L 560 398 C 612 408 664 440 706 480 Z" />
          <path {...detail} d="M 368 264 Q 400 306 440 336 Q 464 314 474 292 M 300 304 Q 360 292 373 372 Q 330 378 304 406 Q 350 446 466 448" />
          <path fill={INK} stroke={colors.rim} strokeWidth="5" strokeLinejoin="round" d="M 506 374 L 656 134 Q 670 110 698 120 L 752 144 Q 776 158 762 188 L 566 418 Z" />
          <path fill={kit} d="M 520 372 L 661 146 Q 672 127 692 134 L 728 150 Q 742 158 734 174 L 562 394 Z" />
          <path {...gear} strokeWidth={5} d="M 458 444 Q 462 402 500 380 L 552 402 Q 566 424 534 434 Q 512 464 480 464 Z" />
          <path fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" d="M 484 404 L 516 440 M 502 394 L 536 428" />
          <path {...body} d="M 336 190 C 330 120 364 72 420 72 C 478 72 510 110 512 160 L 528 174 Q 532 188 514 190 L 506 194 C 511 222 508 262 490 282 Q 470 302 444 294 C 408 282 374 264 360 236 Q 338 226 336 190 Z" />
          <path {...detail} d="M 362 180 Q 440 190 522 180 M 352 182 L 374 236 Q 410 286 460 294 Q 492 284 505 232 M 374 210 Q 434 242 506 226 M 380 244 Q 440 274 498 258 M 414 230 L 420 276 M 458 236 L 460 290" />
        </>
      )}

      {role === 'ALL' && (
        <>
          <path {...body} d="M 356 440 L 354 352 L 318 412 Q 296 436 268 420 L 224 372 L 230 336 L 266 334 L 292 368 L 310 330 Q 320 276 362 256 L 402 238 L 406 214 Q 384 200 382 160 C 380 104 408 80 442 80 C 476 80 494 98 497 118 Q 518 122 520 136 Q 518 146 500 147 L 498 188 Q 494 214 480 226 L 486 240 L 522 256 Q 562 274 580 336 L 596 362 L 632 318 Q 626 286 642 272 L 712 252 Q 728 260 718 292 Q 706 322 682 332 L 622 408 Q 594 428 572 402 L 526 352 L 524 440 Z" />
          <path {...detail} d="M 402 240 Q 420 268 444 288 Q 468 268 486 242 M 386 142 Q 430 122 497 132 M 310 332 Q 338 340 354 356 M 580 338 Q 550 340 526 354" />
          <path {...body} d="M 142 142 Q 144 122 172 118 Q 196 118 204 134 L 268 322 L 230 344 Q 216 334 210 316 Z" />
          <path fill={kit} d="M 154 144 Q 158 132 174 130 Q 190 130 194 140 L 254 312 L 230 326 Q 222 322 219 312 Z" />
          <path {...gear} strokeWidth={5} d="M 224 340 L 266 322 L 276 352 L 240 376 Z" />
          <circle cx="672" cy="238" r="45" {...gear} />
          <path fill="none" stroke={INK} strokeWidth="4" strokeDasharray="8 5" d="M 650 200 Q 682 236 662 280 M 662 196 Q 696 236 676 282" />
        </>
      )}

      {role === 'BOWL' && (
        <>
          <Stumps x={666} top={286} base={420} width={76} kit={kit} />
          <path {...body} d="M 516 240 Q 584 228 625 184 Q 632 166 612 148 Q 562 100 500 84 Q 430 60 364 38 L 350 84 Q 410 96 442 120 L 480 108 Q 522 116 542 142 L 566 172 Q 552 196 520 206 Z" />
          <path {...body} d="M 218 412 L 290 296 Q 334 218 428 192 L 540 196 Q 566 214 556 238 L 520 292 L 434 412 Z" />
          <path {...detail} d="M 286 302 Q 322 366 380 372 M 552 204 Q 558 228 532 250" />
          <path {...body} d="M 426 168 Q 422 116 482 108 Q 538 114 538 166 Q 536 214 484 236 Q 432 222 426 168 Z" />
          <path {...detail} d="M 430 146 Q 480 128 534 148" />
          <circle cx="334" cy="64" r="34" {...gear} />
          <path fill="none" stroke={INK} strokeWidth="4" strokeDasharray="7 4" d="M 318 36 Q 344 62 330 94" />
        </>
      )}

      {role === 'WK' && (
        <>
          <Stumps x={668} top={236} base={450} width={96} kit={kit} />
          <path {...body} d="M 140 450 Q 186 362 236 310 Q 246 230 290 196 Q 330 166 366 160 L 528 180 Q 560 214 562 262 L 610 332 L 592 380 Q 630 402 650 450 L 366 450 Q 326 396 288 450 Z" />
          <path {...detail} d="M 338 196 Q 350 250 340 296 Q 306 298 272 314 Q 272 364 300 376 L 394 382 M 270 214 Q 262 262 272 314" />
          <path {...gear} d="M 514 292 Q 528 250 572 250 Q 616 256 626 312 Q 626 370 576 382 Q 532 386 520 360 Z" />
          <path fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" d="M 548 264 L 538 330 M 574 262 L 566 326 M 600 276 L 588 330" />
          <path {...gear} d="M 390 342 Q 388 320 430 300 Q 454 268 490 268 L 528 310 Q 538 346 510 370 Q 470 402 424 396 Q 398 376 390 342 Z" />
          <path fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" d="M 424 342 Q 436 306 482 302 M 492 272 L 480 304 L 516 326" />
          <path {...body} d="M 360 150 C 356 86 390 54 440 54 C 490 54 512 90 513 130 L 525 143 Q 527 154 511 156 Q 512 220 470 250 Q 440 258 400 226 Q 364 202 360 150 Z" />
          <path {...detail} d="M 372 144 Q 440 156 520 146 M 364 146 L 384 198 Q 414 244 462 250 Q 494 236 509 190 M 382 174 Q 440 200 510 186 M 392 206 Q 440 230 500 214 M 418 192 L 424 234 M 460 198 L 462 246" />
        </>
      )}
    </g>
  );
};
