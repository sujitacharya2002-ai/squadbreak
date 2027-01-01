import React, { useEffect, useState } from 'react';
import { Shield, X } from 'lucide-react';
import type { PlayerCard } from '../data/gddData';
import { AbilityActions, AbilityStage, ConfirmButton, CornerPill, cardRow, onBoards } from './AbilityStage';
import { PlayerTradingCard, splitCardDisplayName } from './PlayerTradingCard';

export interface ShieldCandidate {
  slotKey: string;
  card: PlayerCard;
  label: string;
}

interface ShieldOverlayProps {
  candidates: ShieldCandidate[];
  image?: string;
  serverError: string | null;
  onConfirmShield: (slotKey: string) => void;
  onClose: () => void;
}

const surname = (card: PlayerCard) => splitCardDisplayName(card.name).mainLine;

/** Pick one of your own non-Legend Hot Teammates to protect with your one-time Shield. */
export const ShieldOverlay: React.FC<ShieldOverlayProps> = ({
  candidates,
  image,
  serverError,
  onConfirmShield,
  onClose,
}) => {
  const [selectedKey, setSelectedKey] = useState<string>(candidates[0]?.slotKey ?? '');
  const [submitting, setSubmitting] = useState(false);

  const activeCandidate =
    candidates.find((c) => c.slotKey === selectedKey) ?? candidates[0] ?? null;

  useEffect(() => {
    if (serverError) setSubmitting(false);
  }, [serverError]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <AbilityStage image={image} tone="blue" title="SHIELD 1 PLAYER">
      <CornerPill side="right" label="Close" onClick={onClose}>
        <X aria-hidden="true" />
      </CornerPill>

      <div role="radiogroup" aria-label="Hot Teammates to Shield (protects 1 player against Snatch)">
        {candidates.map((cand, i) => {
          const isSelected = activeCandidate?.slotKey === cand.slotKey;
          return (
            <button
              key={cand.slotKey}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`Shield ${cand.card.name}`}
              disabled={submitting}
              onClick={() => setSelectedKey(cand.slotKey)}
              className={`sbp-b abl-card-pick ${isSelected ? 'is-selected' : ''}`}
              style={onBoards((b, laptop) =>
                cardRow(candidates.length, i, laptop, laptop ? b : { ...b, top: 62, height: 258 }, 5 / 7)
              )}
            >
              <div className="relative w-full h-full">
                <PlayerTradingCard card={cand.card} isTeammate disableInspect />
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 -right-2 w-8 h-8 rounded-full bg-cyan-400 text-slate-950 border-2 border-white shadow-[0_0_16px_rgba(34,211,238,0.85)] flex items-center justify-center"
                  >
                    <Shield className="w-4 h-4 fill-slate-950/20" strokeWidth={2.6} />
                  </span>
                )}
              </div>
              <span className="sr-only">{cand.label}</span>
            </button>
          );
        })}
      </div>

      {candidates.length === 0 && (
        <p
          className="sbp-b abl-label"
          style={onBoards((b, laptop) => [b.margin, laptop ? 340 : 180, b.width - 2 * b.margin, 32, laptop ? 22 : 14])}
        >
          Sign a non-Legend Hot Teammate first to use your Shield.
        </p>
      )}

      {candidates.length > 0 && !serverError && (
        <p
          className="sbp-b abl-label"
          style={onBoards((b, laptop) => [b.margin, laptop ? 592 : 321, b.width - 2 * b.margin, 24, laptop ? 18 : 12])}
        >
          1 player per match. If you give this player away, your Shield is gone.
        </p>
      )}

      {serverError && (
        <p
          role="alert"
          className="sbp-b abl-label is-lost"
          style={onBoards((b, laptop) => [b.margin, laptop ? 592 : 321, b.width - 2 * b.margin, 24, laptop ? 20 : 13])}
        >
          {serverError}
        </p>
      )}

      <AbilityActions>
        <ConfirmButton
          tone="gold"
          disabled={submitting || !activeCandidate}
          onClick={() => {
            if (!activeCandidate) return;
            setSubmitting(true);
            onConfirmShield(activeCandidate.slotKey);
          }}
        >
          <Shield className="w-5 h-5" strokeWidth={2.6} aria-hidden="true" />
          <span>SHIELD {activeCandidate ? surname(activeCandidate.card) : ''}</span>
        </ConfirmButton>
      </AbilityActions>
    </AbilityStage>
  );
};
