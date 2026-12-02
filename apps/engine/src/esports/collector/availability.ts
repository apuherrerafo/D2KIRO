export type LiveCollectorAvailability = { status: "ready" | "disabled" | "unconfigured" };

/**
 * Operational status only: it never exposes the Steam credential or any request details.
 * `disabled` wins so an intentionally off collector is not reported as a provider outage.
 */
export function liveCollectorAvailability(env: Readonly<Record<string, string | undefined>> = process.env): LiveCollectorAvailability {
  if (env.D2KIRO_LIVE_COLLECTOR !== "on") return { status: "disabled" };
  return env.STEAM_WEB_API_KEY ? { status: "ready" } : { status: "unconfigured" };
}
