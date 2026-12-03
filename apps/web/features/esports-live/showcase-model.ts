// ggcopilot LIVE · qué serie presenta el Showcase. Lógica pura: recibe un snapshot ya adaptado.
import { liveSeries, tournamentName } from "./selectors";
import type { LiveSnapshot, Series, ShowcaseItem, ShowcaseState } from "./types";

function byScheduledAsc(a: Series, b: Series): number {
  return (a.scheduledAt ?? "9999").localeCompare(b.scheduledAt ?? "9999");
}

function byScheduledDesc(a: Series, b: Series): number {
  return (b.scheduledAt ?? "").localeCompare(a.scheduledAt ?? "");
}

/** Prioridad: en vivo confirmada → en vivo sin confirmar → próxima programada → último resultado firme.
 *  Una serie con resultado en revisión nunca se destaca: no se presenta un dato en disputa. */
export function pickShowcase(snapshot: LiveSnapshot): ShowcaseItem | null {
  const { confirmed, unconfirmed } = liveSeries(snapshot.series);
  const live = confirmed[0] ?? unconfirmed[0];
  if (live) return { series: live, kind: "live", tournament: tournamentName(snapshot.tournaments, live.tournamentId) };
  const next = snapshot.series.filter((series) => series.status === "SCHEDULED").sort(byScheduledAsc)[0];
  if (next) return { series: next, kind: "upcoming", tournament: tournamentName(snapshot.tournaments, next.tournamentId) };
  const last = snapshot.series.filter((series) => series.status === "FINISHED" && series.verification !== "REVIEW").sort(byScheduledDesc)[0];
  if (last) return { series: last, kind: "result", tournament: tournamentName(snapshot.tournaments, last.tournamentId) };
  return null;
}

export type ShowcaseInput = { phase: "loading" } | { phase: "error" } | { phase: "ready"; data: LiveSnapshot };

/** Un error de carga se muestra como «sin datos»: el Showcase es de descubrimiento y nunca enseña un error técnico. */
export function showcaseStateOf(input: ShowcaseInput): ShowcaseState {
  if (input.phase === "loading") return { kind: "loading" };
  if (input.phase === "error") return { kind: "empty" };
  const item = pickShowcase(input.data);
  if (!item) return { kind: "empty" };
  return { kind: "ready", item, origin: input.data.origin };
}
