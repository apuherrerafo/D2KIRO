export type CalendarMatch = { id: number; tournament: string; startsAt: string; teams: [string, string]; logos: [string | null, string | null] };
export type PublicCalendar = { status: "available" | "unavailable"; acquiredAt: string | null; matches: CalendarMatch[] };
export const UNAVAILABLE_CALENDAR: PublicCalendar = { status: "unavailable", acquiredAt: null, matches: [] };
const MAX_AGE = 600_000;

function name(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 100 && !/[\x00-\x1f\x7f]/.test(value) && !/^(tbd|tba|unknown)$/i.test(value.trim());
}

export function safeCalendarLogo(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.host !== "cdn-api.pandascore.co" || url.username || url.password || url.search || url.hash || !/^\/images\/team\/image\/\d+\/[a-zA-Z0-9_.-]+\.(png|jpe?g|webp)$/i.test(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}

export function parseCalendar(value: unknown, now: number): PublicCalendar {
  if (!value || typeof value !== "object") return UNAVAILABLE_CALENDAR;
  const data = value as Record<string, unknown>;
  if (data.status !== "available" || typeof data.acquiredAt !== "string" || !Array.isArray(data.matches) || data.matches.length > 500) return UNAVAILABLE_CALENDAR;
  const acquired = Date.parse(data.acquiredAt);
  if (!Number.isFinite(acquired) || acquired > now || now - acquired >= MAX_AGE) return UNAVAILABLE_CALENDAR;
  const matches: CalendarMatch[] = [];
  for (const entry of data.matches) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    if (!Number.isSafeInteger(item.id) || !name(item.tournament) || typeof item.startsAt !== "string" || !Array.isArray(item.teams) || item.teams.length !== 2) continue;
    const awaitingTeams = item.teams[0] === "TBD" && item.teams[1] === "TBD";
    if (!awaitingTeams && (!name(item.teams[0]) || !name(item.teams[1]))) continue;
    const starts = Date.parse(item.startsAt);
    if (!Number.isFinite(starts) || starts <= now) continue;
    const id = item.id as number;
    const logos = [0, 1].map(index => {
      const raw = Array.isArray(item.logos) ? item.logos[index] : null;
      const local = `/api/local-team-logo?match=${id}&team=${index}`;
      return raw === local || safeCalendarLogo(raw) ? local : null;
    }) as [string | null, string | null];
    matches.push({ id, tournament: item.tournament, startsAt: new Date(starts).toISOString(), teams: [item.teams[0], item.teams[1]], logos });
  }
  matches.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { status: "available", acquiredAt: data.acquiredAt, matches };
}
