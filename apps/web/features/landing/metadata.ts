/* LANDING-01B · page metadata for the public route. Specific to the product, no marketing claims. */
import type { Metadata } from "next";

const TITLE = "GG Copilot — Draft coach for Dota 2";
const DESCRIPTION = "GG Copilot reads your Dota 2 draft and shows one call with the evidence beside it, read against how you play. Private beta, sign in with Steam.";

export const LANDING_METADATA: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", siteName: "GG Copilot" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};
