import React, { useEffect, useRef, useState } from 'react';
import { STAND_IN_AD_SECONDS, getRewardedAdProvider } from '../utils/rewardedAd';
import { Button, Modal } from './ui';

interface RewardedAdDialogProps {
  /** What the player gets, for example "custom starting coins". */
  reward: string;
  onReward: () => void;
  onClose: () => void;
}

/** Plays a rewarded ad, then unlocks the reward. Closing it early unlocks nothing. */
export const RewardedAdDialog: React.FC<RewardedAdDialogProps> = ({ reward, onReward, onClose }) => {
  const [secondsLeft, setSecondsLeft] = useState(STAND_IN_AD_SECONDS);
  const [failed, setFailed] = useState(false);
  const callbacks = useRef({ onReward, onClose });
  callbacks.current = { onReward, onClose };

  useEffect(() => {
    const provider = getRewardedAdProvider();
    if (provider) {
      let cancelled = false;
      provider()
        .then((watched) => {
          if (cancelled) return;
          if (watched) callbacks.current.onReward();
          else callbacks.current.onClose();
        })
        .catch(() => !cancelled && setFailed(true));
      return () => {
        cancelled = true;
      };
    }
    const timer = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const done = secondsLeft === 0;
  return (
    <Modal onClose={onClose} closeOnBackdrop={false} ariaLabel="Watch an ad" title="Watch an ad" size="sm" bodyClassName="p-4">
      <div className="space-y-4 text-center">
        <div className="grid aspect-video place-items-center rounded-xl border border-dashed border-[#5C8DF5] bg-[#020A22] p-4">
          {failed ? (
            <p className="text-base text-white">The ad did not load. Please try again.</p>
          ) : (
            <div>
              <p className="font-display text-xl font-bold text-white">Ad space</p>
              <p className="mt-1 text-base text-[#C3D3F5]" role="status">
                {done ? 'Finished' : `${secondsLeft} seconds left`}
              </p>
            </div>
          )}
        </div>
        <Button variant="primary" size="full" disabled={!done || failed} onClick={onReward}>
          Unlock {reward}
        </Button>
      </div>
    </Modal>
  );
};
