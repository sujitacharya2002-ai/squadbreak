import React from 'react';
import type { SquadPowerDef, SquadPowerStatus } from '../../types/squad';
import { PowerCardFace } from '../PowerTradingCard';
import { Button, Modal } from '../ui';
import type { SquadSport } from './squadSport';

interface SquadPowerCardProps {
  sport: SquadSport;
  def: SquadPowerDef;
  status: SquadPowerStatus;
  /** The match is on, so a ready card can be used */
  canUse: boolean;
  onClick?: () => void;
}

const SquadPowerCard: React.FC<SquadPowerCardProps> = ({ sport, def, status, canUse, onClick }) => {
  const isBonus = def.category === 'BONUS';
  const isFlipped = Boolean(status.flipped);
  const isUsed = !isFlipped && status.state === 'ACTIVATED';
  const isReady = !isFlipped && !isBonus && status.canActivate && canUse;
  const progress = `${Math.min(status.current, status.target)}/${status.target}`;
  return (
    <PowerCardFace
      title={def.name}
      {...sport.powerLooks[def.id]}
      runtimeStatus={isFlipped ? 'USED' : isUsed ? (isBonus ? 'ACTIVE' : 'USED') : isReady ? 'READY' : 'UNAVAILABLE'}
      chip={isFlipped ? 'FLIPPED' : isUsed ? (isBonus ? `+${def.bonusPoints}` : 'USED') : isReady ? 'USE' : progress}
      tooltip={
        isFlipped
          ? `${def.name}: Converted into a Hot teammate via Power Flip.`
          : isBonus
          ? `${def.name}: ${def.requirementText}, ${def.rewardLabel} (automatic)`
          : `${def.name}: ${def.requirementText}, ${def.rewardLabel}`
      }
      matchPlayerAspect
      onClick={onClick}
    />
  );
};

interface SquadPowerTrayProps {
  sport: SquadSport;
  statuses: readonly SquadPowerStatus[];
  canUse: (def: SquadPowerDef) => boolean;
  onOpen: (powerId: string) => void;
}

/** The power cards under the squad. */
export const SquadPowerTray: React.FC<SquadPowerTrayProps> = ({ sport, statuses, canUse, onOpen }) => (
  <div className="sb-auction-power-scroll flex-1 min-w-0 h-full min-h-0">
    <div className="sb-auction-power-row flex flex-nowrap items-center">
      {sport.rules.powerCards.map((def) => {
        const { id, category } = def;
        const status = statuses.find((s) => s.id === id);
        if (!status) return null;
        const isLit = (status.state === 'ACTIVATED' && category === 'BONUS') || (status.canActivate && canUse(def));
        return (
          <div
            key={id}
            data-power={id}
            className={`sb-auction-power-slot rounded-[13px] transition-all duration-200 hover:scale-[1.04] hover:z-20 ${
              isLit ? 'ring-2 ring-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]' : ''
            }`}
          >
            <SquadPowerCard sport={sport} def={def} status={status} canUse={canUse(def)} onClick={() => onOpen(id)} />
          </div>
        );
      })}
    </div>
  </div>
);

interface SquadPowerModalProps {
  sport: SquadSport;
  def: SquadPowerDef;
  status: SquadPowerStatus;
  canUse: boolean;
  onUse: () => void;
  onClose: () => void;
}

/** What a power card needs, what it gives, and the button to use it. */
export const SquadPowerModal: React.FC<SquadPowerModalProps> = ({ sport, def, status, canUse, onUse, onClose }) => {
  const isBonus = def.category === 'BONUS';
  const isFlipped = Boolean(status.flipped);
  const isUsed = !isFlipped && status.state === 'ACTIVATED';
  const isReady = !isFlipped && !isBonus && status.canActivate && canUse;
  return (
    <Modal
      ariaLabel={def.name}
      title={def.name}
      size="md"
      zLayer="overlay"
      onClose={onClose}
      bodyClassName="p-5"
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="secondary" size="md" onClick={onClose}>
            Close
          </Button>
          {!isBonus && !isFlipped && (
            <Button variant="gold" size="md" disabled={!isReady} onClick={onUse}>
              {isUsed ? 'Used' : 'Choose a Legend'}
            </Button>
          )}
        </div>
      }
    >
      <div className="squad-power-pop">
        <div>
          <SquadPowerCard sport={sport} def={def} status={status} canUse={canUse} />
        </div>
        <div className="min-w-0 space-y-3 text-base leading-snug text-blue-100">
          <p>{def.description}</p>
          <p className="font-display text-2xl font-black text-[#FDE047]">{def.rewardLabel}</p>
          <p className="font-bold text-white">
            {isFlipped
              ? 'Converted into a Hot teammate via Power Flip.'
              : isBonus
              ? isUsed
                ? `Active automatically — +${def.bonusPoints} pts added while your squad qualifies.`
                : `Activates automatically when met · Progress: ${status.progressLabel.replace(' | ', ', ')}`
              : isUsed
              ? 'You have used this card.'
              : `Progress: ${status.progressLabel.replace(' | ', ', ')}`}
          </p>
        </div>
      </div>
    </Modal>
  );
};
