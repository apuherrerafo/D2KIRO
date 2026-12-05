/* LANDING-01B · page metadata for the public route. Specific to the product, no marketing claims. */
import type { Metadata } from "next";

const TITLE = "ggcopilot — Draft coach for Dota 2";
const DESCRIPTION = "Discover ggcopilot: a personalized Dota 2 draft coach in development and a preview of the upcoming professional match experience.";

export const LANDING_METADATA: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", siteName: "ggcopilot", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/opengraph-image"] },
};
