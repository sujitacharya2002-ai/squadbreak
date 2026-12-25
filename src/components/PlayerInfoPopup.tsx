import React from 'react';
import {
  ContinentRegion,
  PlayerCard,
  getNationContinent,
  normalizeDomesticLeague,
} from '../data/gddData';
import { CountryFlag } from './CountryFlag';
import { TEAMMATE_SYNERGY_RULES } from '../config/rulesConfig';
import { useGameCanvas } from './GameViewport';
import { Button, Modal } from './ui';

const CONTINENT_LABEL: Record<ContinentRegion, string> = {
  AFRICA: 'Africa',
  ASIA: 'Asia',
  EUROPE: 'Europe',
  AMERICAS: 'Americas',
  OCEANIA: 'Oceania',
  OTHER: 'International',
};

const TIER_ACCENT: Record<string, string> = {
  LEGEND: 'border-amber-300/60',
  ELITE: 'border-purple-400/55',
  GOLD: 'border-amber-400/50',
  SILVER: 'border-slate-300/45',
  BRONZE: 'border-orange-400/45',
};

const TIER_TEXT: Record<string, string> = {
  LEGEND: 'text-amber-200',
  ELITE: 'text-purple-300',
  GOLD: 'text-amber-300',
  SILVER: 'text-slate-200',
  BRONZE: 'text-orange-300',
};

interface PlayerInfoPopupProps {
  card: PlayerCard;
  displayPoints: number;
  tierKey: 'BRONZE' | 'SILVER' | 'GOLD' | 'ELITE' | 'LEGEND';
  tierLabel: string;
  roleLabel: string;
  shirtNumber: number;
  isSpecialMatch?: boolean;
  isTeammate?: boolean;
  cardPreview: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  onClose: () => void;
}

export const PlayerInfoPopup: React.FC<PlayerInfoPopupProps> = ({
  card,
  displayPoints,
  tierKey,
  tierLabel,
  roleLabel,
  shirtNumber,
  isSpecialMatch = false,
  isTeammate = false,
  cardPreview,
  actionLabel,
  onAction,
  onClose,
}) => {
  const { inGameCanvas } = useGameCanvas();

  const statLabels =
    card.position === 'GK'
      ? ['DIV', 'HAN', 'KIC', 'REF', 'SPD', 'POS']
      : ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];

  const continent = CONTINENT_LABEL[getNationContinent(card.nationality)];
  const domesticLeague = normalizeDomesticLeague(card.domesticLeague);
  const posCode = (card.fc27Position || card.position).toUpperCase();
  const borderClass = isSpecialMatch
    ? 'border-amber-300/70'
    : isTeammate
    ? 'border-sky-400/65'
    : TIER_ACCENT[tierKey] ?? 'border-blue-400/45';
  const tierTextClass = isSpecialMatch
    ? 'text-amber-300'
    : TIER_TEXT[tierKey] ?? 'text-blue-200';

  return (
    <Modal
      open
      onClose={onClose}
      ariaLabel={`${card.name} player info`}
      size="sm"
      zLayer="priority"
      showBackdropArt={false}
      panelClassName={`${inGameCanvas ? '!max-w-[560px]' : '!max-w-[460px]'} ${borderClass} bg-[#051438]/96 shadow-[0_24px_70px_rgba(0,0,0,0.85)]`}
      title={
        <span className="flex items-baseline gap-2 min-w-0">
          <span className="truncate">{card.name}</span>
          <span className="font-mono text-xs font-bold text-slate-400 shrink-0 tabular-nums">
            #{shirtNumber}
          </span>
        </span>
      }
      subtitle={
        <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
          <span className={`font-bold ${tierTextClass}`}>
            {isSpecialMatch ? `Special ${tierLabel}` : tierLabel}
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="text-white font-bold">{displayPoints} PTS</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>OVR {card.fifaRating}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>{posCode}</span>
        </span>
      }
      footer={
        actionLabel && onAction ? (
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                onClose();
                onAction();
              }}
            >
              {actionLabel}
            </Button>
          </div>
        ) : undefined
      }
    >

        {/* Center Square Content: Card Visual + Structured Player Dossier */}
        <div
          className="p-3 lg:p-4 flex items-center gap-4"
        >
          <div className={`${inGameCanvas ? 'w-[132px] lg:w-[172px]' : 'w-[126px] sm:w-[144px]'} shrink-0`}>
            {cardPreview}
          </div>

          <div className="w-full flex-1 min-w-0 divide-y divide-white/10 text-xs">
            <div className="py-1 lg:py-1.5 first:pt-0 flex items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">Club</span>
              <span
                className={`font-semibold text-right truncate ${
                  isSpecialMatch
                    ? 'text-amber-300'
                    : isTeammate
                    ? 'text-sky-300'
                    : 'text-white'
                }`}
                title={card.club}
              >
                {card.club}
              </span>
            </div>

            <div className="py-1 lg:py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">League</span>
              <span className="font-semibold text-blue-200 text-right truncate" title={domesticLeague}>
                {card.tier === 'LEGEND' ? `${domesticLeague} · 10P` : domesticLeague}
              </span>
            </div>

            <div className="py-1 lg:py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">Nation</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-white min-w-0">
                <CountryFlag nationality={card.nationality} size="xs" />
                <span className="truncate">{card.nationality}</span>
              </span>
            </div>

            <div className="py-1 lg:py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">Region</span>
              <span className="font-medium text-slate-200 text-right truncate">{continent}</span>
            </div>

            <div className="py-1 lg:py-1.5 flex items-center justify-between gap-2">
              <span className="text-slate-400 shrink-0">Role</span>
              <span className="font-medium text-slate-200 text-right truncate">
                {roleLabel.charAt(0) + roleLabel.slice(1).toLowerCase()} · {card.position} Deck
              </span>
            </div>

            <div className="py-1 lg:py-1.5 last:pb-0 flex items-center justify-between gap-2 font-mono tabular-nums">
              <span className="font-sans text-slate-400 shrink-0">Profile</span>
              <span className="text-[11px] text-slate-200 text-right whitespace-nowrap">
                {card.preferredFoot} · SM {card.skillMoves}★ · WF {card.weakFoot}★
              </span>
            </div>
          </div>
        </div>

        {/* Bottom 6-Attribute Stat Bar */}
        <div className="px-4 py-2 lg:py-3 border-t border-white/10 bg-black/25 space-y-1.5 lg:space-y-2">
          <div className="grid grid-cols-6 gap-2">
            {statLabels.map((label, idx) => {
              const val = card.stats[idx] ?? 70;
              const barColor =
                val >= 85
                  ? 'bg-blue-500'
                  : val >= 75
                  ? 'bg-amber-400'
                  : 'bg-slate-400';
              return (
                <div key={label} className="text-center space-y-1">
                  <div className="font-mono text-[9.5px] font-semibold text-slate-400">
                    {label}
                  </div>
                  <div className="font-mono text-sm font-extrabold text-white tabular-nums leading-none">
                    {val}
                  </div>
                  <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(15, val))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {card.playstyles.length > 0 && (
            <div className="pt-1.5 border-t border-white/10 text-[11px] text-slate-300 truncate">
              <span className="text-slate-400">Playstyles: </span>
              <span className="text-blue-200 font-medium">
                {card.playstyles.slice(0, 4).join(' · ')}
              </span>
            </div>
          )}

          {isSpecialMatch && (
            <div className="pt-1.5 border-t border-white/10 text-[11px] text-amber-200 font-medium">
              Hot Player anchor · Hold {TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+ {card.club} teammates for Final Whistle.
            </div>
          )}

          {isTeammate && !isSpecialMatch && (
            <div className="pt-1.5 border-t border-white/10 text-[11px] text-sky-200 font-medium">
              Hot Club Teammate ({card.club}): counts toward Final Whistle ({TEAMMATE_SYNERGY_RULES.requiredForFinalWhistle}+), +{TEAMMATE_SYNERGY_RULES.bonusPoints}P ({TEAMMATE_SYNERGY_RULES.bonusThreshold}+), and Rule Break ({TEAMMATE_SYNERGY_RULES.ruleBreakThreshold}+).
            </div>
          )}
        </div>

    </Modal>
  );
};
