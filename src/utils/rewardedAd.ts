/**
 * Rewarded ads. No ad network is connected yet, so the lobby shows a short stand-in instead.
 * To go live, register the network's "show rewarded ad" call once at startup with setRewardedAdProvider.
 */
export type RewardedAdProvider = () => Promise<boolean>;

/** Seconds the stand-in runs before it pays out. */
export const STAND_IN_AD_SECONDS = 5;

let provider: RewardedAdProvider | null = null;

export function setRewardedAdProvider(next: RewardedAdProvider | null): void {
  provider = next;
}

export function getRewardedAdProvider(): RewardedAdProvider | null {
  return provider;
}
