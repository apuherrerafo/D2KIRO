import type { AdPlacementId } from "@/lib/analytics";

/**
 * Contract for a future, approved network adapter. Implementations stay outside this package
 * until legal, commercial and performance approval exists; this interface keeps that decision at
 * the integration boundary rather than scattering vendor calls through Home, LIVE or content.
 */
export type ApprovedAdNetworkAdapter = {
  mount: (input: { container: HTMLElement; placement: AdPlacementId }) => (() => void) | void;
};

export function canActivateNetworkAd(advertisingConsent: boolean, adapter: ApprovedAdNetworkAdapter | null): boolean {
  return advertisingConsent && adapter !== null;
}
