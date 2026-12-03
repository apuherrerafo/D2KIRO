"use client";

import { useEffect } from "react";
import { trackEvent, type AdPlacementId } from "@/lib/analytics";
import { AD_PLACEMENTS, isSafeAdDestination, type AdPlacement as AdPlacementConfig } from "./placements";
import styles from "./AdPlacement.module.css";

type AdPlacementProps = {
  placement: AdPlacementId;
  promotion?: AdPlacementConfig;
};

function externalAnchorProps(href: string): { rel?: string; target?: string } {
  if (!href.startsWith("http")) return {};
  return { rel: "noopener noreferrer", target: "_blank" };
}

function useAdImpression(promotion: AdPlacementConfig) {
  useEffect(() => {
    trackEvent({ name: "ad_impression", properties: { campaign: promotion.campaign, placement: promotion.placement } });
  }, [promotion.campaign, promotion.placement]);
}

export function AdPlacement({ placement, promotion }: AdPlacementProps) {
  const selectedPromotion = promotion ?? AD_PLACEMENTS[placement];
  useAdImpression(selectedPromotion);

  function handleClick() {
    trackEvent({ name: "ad_clicked", properties: { campaign: selectedPromotion.campaign, placement: selectedPromotion.placement } });
  }

  if (!isSafeAdDestination(selectedPromotion.href)) return null;
  const anchorProps = externalAnchorProps(selectedPromotion.href);
  return (
    <aside aria-label="Promoción" className={styles.slot} data-placement={selectedPromotion.placement}>
      <p className={styles.eyebrow}>{selectedPromotion.sponsorName ? `Patrocinado por ${selectedPromotion.sponsorName}` : "D2 Copilot"}</p>
      <p className={styles.description}>{selectedPromotion.description}</p>
      <a className={styles.link} href={selectedPromotion.href} onClick={handleClick} {...anchorProps}>{selectedPromotion.label}</a>
    </aside>
  );
}
