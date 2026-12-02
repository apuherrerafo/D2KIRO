import { getConsent } from "./consent";

export type ContentType = "patch-analysis" | "pro-scene" | "news" | "guide" | "original-analysis" | "community-feed";
export type AnalyticsSurface = "home" | "live" | "blog" | "discover";
export type AdPlacementId = "home-inline" | "live-sidebar" | "content-inline";
export type AdCampaign = "d2copilot" | "direct-sponsor";

type AnalyticsEventProperties = {
  acquisition_landing_view: { source: "direct" | "organic" | "referral" | "campaign" };
  acquisition_cta_clicked: { destination: "waitlist" | "steam-login" | "live" | "content"; surface: AnalyticsSurface };
  registration_completed: { method: "steam" };
  activation_completed: { step: "profile" | "hero-pool" | "first-draft" };
  steam_linked: { status: "linked" };
  first_login: Record<never, never>;
  live_started: { source: "manual" | "gsi" };
  series_viewed: { competition: "esports"; seriesId: string };
  engagement_recorded: { seconds: number; surface: AnalyticsSurface };
  content_viewed: { contentId: string; contentType: ContentType };
  ad_impression: { campaign: AdCampaign; placement: AdPlacementId };
  ad_clicked: { campaign: AdCampaign; placement: AdPlacementId };
};

export type AnalyticsEvent = {
  [Name in keyof AnalyticsEventProperties]: { name: Name; properties: AnalyticsEventProperties[Name] };
}[keyof AnalyticsEventProperties];

type AnalyticsPurpose = "advertising" | "measurement";

const EVENT_PURPOSE: Record<AnalyticsEvent["name"], AnalyticsPurpose> = {
  acquisition_landing_view: "measurement",
  acquisition_cta_clicked: "measurement",
  registration_completed: "measurement",
  activation_completed: "measurement",
  steam_linked: "measurement",
  first_login: "measurement",
  live_started: "measurement",
  series_viewed: "measurement",
  engagement_recorded: "measurement",
  content_viewed: "measurement",
  ad_impression: "advertising",
  ad_clicked: "advertising",
};

export type AnalyticsPacket = AnalyticsEvent & {
  occurredAt: string;
  schemaVersion: 1;
};

const SAFE_IDENTIFIER = /^[a-z0-9-]{1,64}$/;

function hasSafeProperties(event: AnalyticsEvent): boolean {
  if (event.name === "content_viewed") return SAFE_IDENTIFIER.test(event.properties.contentId);
  if (event.name === "series_viewed") return SAFE_IDENTIFIER.test(event.properties.seriesId);
  if (event.name === "engagement_recorded") return Number.isInteger(event.properties.seconds) && event.properties.seconds >= 1 && event.properties.seconds <= 3600;
  return true;
}

/**
 * Browser-only transport boundary. It exposes a consent-gated CustomEvent for an approved
 * analytics provider to subscribe to later; it intentionally performs no network request itself.
 */
export function trackEvent(event: AnalyticsEvent): boolean {
  if (typeof window === "undefined" || !hasSafeProperties(event)) return false;
  const consent = getConsent();
  if (!consent[EVENT_PURPOSE[event.name]]) return false;
  const packet: AnalyticsPacket = { ...event, occurredAt: new Date().toISOString(), schemaVersion: 1 };
  window.dispatchEvent(new CustomEvent<AnalyticsPacket>("d2copilot:analytics", { detail: packet }));
  return true;
}

export function recordEngagement(surface: AnalyticsSurface, startedAt: number, now = Date.now()): boolean {
  const seconds = Math.round((now - startedAt) / 1_000);
  return trackEvent({ name: "engagement_recorded", properties: { seconds, surface } });
}
