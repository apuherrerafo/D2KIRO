import type { AdCampaign, AdPlacementId } from "@/lib/analytics";

export type AdPlacement = {
  campaign: AdCampaign;
  description: string;
  href: string;
  label: string;
  placement: AdPlacementId;
  sponsorName?: string;
};

/** Slots are rendered synchronously, so no late third-party response can shift page content. */
export const AD_PLACEMENTS: Record<AdPlacementId, AdPlacement> = {
  "home-inline": {
    campaign: "d2copilot",
    description: "Prepara tu pool y llega al draft con decisiones claras.",
    href: "/waitlist",
    label: "Conoce D2 Copilot",
    placement: "home-inline",
  },
  "live-sidebar": {
    campaign: "d2copilot",
    description: "Tu próxima partida también puede empezar con una práctica guiada.",
    href: "/simulator",
    label: "Practicar un draft",
    placement: "live-sidebar",
  },
  "content-inline": {
    campaign: "d2copilot",
    description: "Convierte lo que lees en una decisión práctica durante tu próximo draft.",
    href: "/waitlist",
    label: "Probar D2 Copilot",
    placement: "content-inline",
  },
};

const INTERNAL_AD_ORIGIN = "https://d2copilot.invalid";
const UNSAFE_AD_TARGET_CHARACTERS = /[\\\u0000-\u001f\u007f]/;

export function isSafeAdDestination(value: string): boolean {
  if (UNSAFE_AD_TARGET_CHARACTERS.test(value)) return false;
  try {
    if (value.startsWith("/")) return new URL(value, INTERNAL_AD_ORIGIN).origin === INTERNAL_AD_ORIGIN;
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
