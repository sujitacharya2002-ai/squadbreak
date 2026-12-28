import React from 'react';
import { NBA10_POWER_CARDS, NBA10_POWER_CARD_BY_ID } from '../../data/nba10Config';
import type { Nba10PowerCardId, Nba10PowerCardStatus } from '../../types/nba10';
import { PowerCardFace, SPEC_POWER_THEMES, type SpecPowerTheme } from '../PowerTradingCard';
import { Button, Modal } from '../ui';

const ART = '/src/assets/images';

const LOOKS: Record<Nba10PowerCardId, { theme: SpecPowerTheme; art: string }> = {
  ALL_STARS: { theme: SPEC_POWER_THEMES.GOLDMAN, art: `${ART}/power_nba_all_stars.jpg` },
  CONFERENCE: { theme: SPEC_POWER_THEMES.COUNTRYMEN, art: `${ART}/power_nba_conference.jpg` },
  CLUBSIDE: { theme: SPEC_POWER_THEMES.SAVANNAH, art: `${ART}/power_nba_clubside.jpg` },
  GOLDEN_HOOPS: { theme: SPEC_POWER_THEMES.LEGEND_TRADE, art: `${ART}/power_nba_golden_hoops.jpg` },
  // The same card as in soccer and cricket
  ELITEMAN: { theme: SPEC_POWER_THEMES.ELITE_SQUAD, art: `${ART}/power_elite_squad_1797570217875.jpg` },
  BACKCOURT_KINGS: { theme: SPEC_POWER_THEMES.RISING_SUN, art: `${ART}/power_nba_backcourt_kings.jpg` },
  FRONTCOURT_FORCE: { theme: SPEC_POWER_THEMES.CHEMISTRY, art: `${ART}/power_nba_frontcourt_force.jpg` },
  FRANCHISE_TOUR: { theme: SPEC_POWER_THEMES.EURO_GLORY, art: `${ART}/power_nba_franchise_tour.jpg` },
};

interface NbaPowerCardProps {
  status: Nba10PowerCardStatus;
  /** The match is on, so a ready card can be used */
  canUse: boolean;
  onClick?: () => void;
}

const NbaPowerCard: React.FC<NbaPowerCardProps> = ({ status, canUse, onClick }) => {
  const def = NBA10_POWER_CARD_BY_ID[status.id];
  const isBonus = def.category === 'BONUS';
  const isUsed = status.state === 'ACTIVATED';
  const isReady = status.canActivate && canUse;
  const progress = `${Math.min(status.current, status.target)}/${status.target}`;
  return (
    <PowerCardFace
      title={def.name}
      {...LOOKS[status.id]}
      runtimeStatus={isUsed ? (isBonus ? 'ACTIVE' : 'USED') : isReady ? 'READY' : 'UNAVAILABLE'}
      chip={isUsed ? (isBonus ? `+${def.bonusPoints}` : 'USED') : isReady ? 'USE' : progress}
      tooltip={`${def.name}: ${def.requirementText}, ${def.rewardLabel}`}
      matchPlayerAspect
      onClick={onClick}
    />
  );
};

interface NbaPowerTrayProps {
  statuses: readonly Nba10PowerCardStatus[];
  canUse: boolean;
  onOpen: (powerId: Nba10PowerCardId) => void;
}

/** The eight power cards under the court. */
export const NbaPowerTray: React.FC<NbaPowerTrayProps> = ({ statuses, canUse, onOpen }) => (
  <div className="sb-auction-power-scroll flex-1 min-w-0 h-full min-h-0">
    <div className="sb-auction-power-row flex flex-nowrap items-center">
      {NBA10_POWER_CARDS.map(({ id, category }) => {
        const status = statuses.find((s) => s.id === id);
        if (!status) return null;
        const isLit = (status.state === 'ACTIVATED' && category === 'BONUS') || (status.canActivate && canUse);
        return (
          <div
            key={id}
            data-power={id}
            className={`sb-auction-power-slot rounded-[13px] transition-all duration-200 hover:scale-[1.04] hover:z-20 ${
              isLit ? 'ring-2 ring-[#FDE047] shadow-[0_0_16px_rgba(253,224,71,0.5)]' : ''
            }`}
          >
            <NbaPowerCard status={status} canUse={canUse} onClick={() => onOpen(id)} />
          </div>
        );
      })}
    </div>
  </div>
);

interface NbaPowerModalProps {
  status: Nba10PowerCardStatus;
  canUse: boolean;
  onUse: () => void;
  onClose: () => void;
}

/** What a power card needs, what it gives, and the button to use it. */
export const NbaPowerModal: React.FC<NbaPowerModalProps> = ({ status, canUse, onUse, onClose }) => {
  const def = NBA10_POWER_CARD_BY_ID[status.id];
  const isUsed = status.state === 'ACTIVATED';
  const isReady = status.canActivate && canUse;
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
          <Button variant="gold" size="md" disabled={!isReady} onClick={onUse}>
            {isUsed ? 'Used' : def.category === 'TRADE' ? 'Choose a Legend' : `Add ${def.bonusPoints} points`}
          </Button>
        </div>
      }
    >
      <div className="nba-power-pop">
        <div>
          <NbaPowerCard status={status} canUse={canUse} />
        </div>
        <div className="min-w-0 space-y-3 text-base leading-snug text-blue-100">
          <p>{def.description}</p>
          <p className="font-display text-2xl font-black text-[#FDE047]">{def.rewardLabel}</p>
          <p className="font-bold text-white">
            {isUsed ? 'You have used this card.' : `Progress: ${status.progressLabel.replace(' | ', ', ')}`}
          </p>
        </div>
      </div>
    </Modal>
  );
};
