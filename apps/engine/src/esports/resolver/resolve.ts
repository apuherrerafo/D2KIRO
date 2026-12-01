// Match Resolver: clasifica cada partida de Steam con el descubrimiento de ligas y, si es profesional, intenta
// enriquecerla con PandaScore. Función pura: el reloj y la memoria de continuidad entran y salen como datos.
//  - amateur: se excluye y no se conserva ningún dato de la partida;
//  - pending: sin clasificación segura, se conserva aparte (nunca se publica como profesional);
//  - professional: existe siempre con lo que dice Steam; PandaScore sólo la enriquece cuando hay evidencia estructural.
// Una asociación ambigua nunca elige ganador y una caída de PandaScore no inventa nada.
import type {
  AmbiguousLink,
  LeagueId,
  LeagueVerdict,
  LinkCandidate,
  LiveSnapshot,
  MatchedLink,
  PandaScoreId,
  SteamId,
  StructuralEvidence,
  WeakEvidence,
  Game,
  Series,
} from "../contracts";
import { evaluateCandidate } from "./candidate";
import type { Evaluation } from "./candidate";
import { continuationsOf, nextMemory, rostersOf, teamKeyOf, teamWinsOf } from "./memory";
import type { ResolutionMemory, TrackedMatch } from "./memory";

export interface PandaScoreCatalog {
  readonly series: readonly Series[];
  readonly games: readonly Game[];
}

export interface ResolverInput {
  readonly snapshots: readonly LiveSnapshot[];
  readonly classify: (id: LeagueId) => LeagueVerdict;
  // null = PandaScore no disponible en esta lectura.
  readonly pandaScore: PandaScoreCatalog | null;
  readonly memory: ResolutionMemory;
  readonly nowMs: number;
}

export type UnlinkedReason = "pandascore_unavailable" | "teams_unknown" | "no_candidate" | "insufficient_evidence";

export type PandaScoreResolution =
  | { readonly status: "matched"; readonly link: MatchedLink }
  | { readonly status: "ambiguous"; readonly reason: "multiple_series"; readonly seriesIds: readonly PandaScoreId[] }
  | { readonly status: "ambiguous"; readonly reason: "multiple_lobbies"; readonly link: AmbiguousLink }
  | { readonly status: "unlinked"; readonly reason: UnlinkedReason; readonly evidence: readonly WeakEvidence[] };

export interface ResolvedMatch {
  readonly snapshot: LiveSnapshot;
  readonly league: LeagueVerdict;
  readonly pandaScore: PandaScoreResolution;
}

export interface PendingMatch {
  readonly snapshot: LiveSnapshot;
  // Sin liga en la partida no hay veredicto.
  readonly league?: LeagueVerdict;
}

export interface ExcludedMatch {
  readonly steamMatchId: SteamId;
  readonly leagueId: LeagueId;
  readonly reason: "amateur";
}

export interface ResolverOutput {
  readonly professional: readonly ResolvedMatch[];
  readonly pending: readonly PendingMatch[];
  readonly excluded: readonly ExcludedMatch[];
  readonly memory: ResolutionMemory;
}

interface Claim {
  readonly snapshot: LiveSnapshot;
  readonly series: Series;
  readonly evaluation: Evaluation;
}

type Slot = { resolution: PandaScoreResolution } | { claim: Claim };

export function resolveLiveMatches(input: ResolverInput): ResolverOutput {
  const professional: LiveSnapshot[] = [];
  const verdicts = new Map<LiveSnapshot, LeagueVerdict>();
  const pending: PendingMatch[] = [];
  const excluded: ExcludedMatch[] = [];
  // Partidas amateur: sólo se usan, de forma transitoria, para detectar disputas; nada de ellas se conserva ni se publica.
  const transient: LiveSnapshot[] = [];
  for (const snapshot of input.snapshots) {
    if (snapshot.leagueId === undefined) {
      pending.push({ snapshot });
      continue;
    }
    const verdict = input.classify(snapshot.leagueId);
    if (verdict.classification === "professional") {
      professional.push(snapshot);
      verdicts.set(snapshot, verdict);
    } else if (verdict.classification === "pending") pending.push({ snapshot, league: verdict });
    else {
      excluded.push({ steamMatchId: snapshot.steamMatchId, leagueId: snapshot.leagueId, reason: "amateur" });
      transient.push(snapshot);
    }
  }

  const present = new Set(input.snapshots.map((snapshot) => snapshot.steamMatchId as string));
  const slots = new Map<LiveSnapshot, Slot>();
  // TODOS los lobbies compatibles con cada serie, también los que dudan entre varias series o sólo tienen evidencia
  // débil: una serie disputada no se asigna a ningún lobby, aunque otro encaje con ella sin competencia aparente.
  const contenders = new Map<PandaScoreId, Claim[]>();
  for (const snapshot of professional) {
    const { slot, fits } = evaluateSnapshot(snapshot, input, present);
    slots.set(snapshot, slot);
    for (const fit of fits) contenders.set(fit.series.id, [...(contenders.get(fit.series.id) ?? []), fit]);
  }
  // Una partida de liga sin clasificar (pendiente) o amateur con los mismos equipos puede ser la real (la clasificación de
  // la liga puede estar equivocada): también disputa la serie, aunque ella misma no se resuelva ni se conserve.
  for (const snapshot of [...pending.map((entry) => entry.snapshot), ...transient]) {
    for (const fit of evaluateSnapshot(snapshot, input, present).fits) contenders.set(fit.series.id, [...(contenders.get(fit.series.id) ?? []), fit]);
  }

  const resolved: ResolvedMatch[] = professional.map((snapshot) => {
    const slot = slots.get(snapshot)!;
    const league = verdicts.get(snapshot)!;
    if ("resolution" in slot) return { snapshot, league, pandaScore: slot.resolution };
    const competing = contenders.get(slot.claim.series.id)!;
    if (competing.length === 1) return { snapshot, league, pandaScore: { status: "matched", link: matchedLink(slot.claim) } };
    return { snapshot, league, pandaScore: { status: "ambiguous", reason: "multiple_lobbies", link: ambiguousLink(slot.claim.series.id, competing) } };
  });

  const tracked: TrackedMatch[] = resolved.flatMap(({ snapshot, pandaScore }) => {
    const teamKey = teamKeyOf(snapshot);
    if (teamKey === undefined || snapshot.leagueId === undefined) return [];
    const wins = teamWinsOf(snapshot);
    const rosters = rostersOf(snapshot);
    if (rosters === undefined) return [];
    return [
      {
        steamMatchId: snapshot.steamMatchId,
        leagueId: snapshot.leagueId,
        teamKey,
        rosters,
        ...(wins === undefined ? {} : { teamWins: wins }),
        ...(snapshot.bestOf === undefined ? {} : { bestOf: snapshot.bestOf }),
        ...(pandaScore.status === "matched" ? { linkedSeriesId: pandaScore.link.pandaScoreSeriesId } : {}),
        lastSeenMs: input.nowMs,
      },
    ];
  });
  return { professional: resolved, pending, excluded, memory: nextMemory(input.memory, tracked, input.nowMs) };
}

function evaluateSnapshot(snapshot: LiveSnapshot, input: ResolverInput, present: ReadonlySet<string>): { slot: Slot; fits: Claim[] } {
  const unlinked = (reason: UnlinkedReason, evidence: readonly WeakEvidence[] = [], fits: Claim[] = []) => ({
    slot: { resolution: { status: "unlinked", reason, evidence } } as Slot,
    fits,
  });
  if (input.pandaScore === null) return unlinked("pandascore_unavailable");
  if (teamKeyOf(snapshot) === undefined) return unlinked("teams_unknown");
  const continuations = continuationsOf(snapshot, input.memory, present, input.nowMs);
  // Si las predecesoras apuntan a más de una serie, la continuidad es ambigua y no se usa.
  const inherited = continuations.length === 1 ? continuations[0] : undefined;
  const fits: Claim[] = [];
  for (const series of input.pandaScore.series) {
    const games = input.pandaScore.games.filter((game) => game.seriesId === series.id);
    const evaluation = evaluateCandidate(snapshot, series, games, inherited?.seriesId === series.id ? inherited : undefined);
    if (evaluation.fits) fits.push({ snapshot, series, evaluation });
  }
  if (fits.length === 0) return unlinked("no_candidate");
  if (fits.length > 1) {
    return { slot: { resolution: { status: "ambiguous", reason: "multiple_series", seriesIds: fits.map((fit) => fit.series.id) } }, fits };
  }
  const only = fits[0]!;
  if (only.evaluation.structural.length === 0) return unlinked("insufficient_evidence", only.evaluation.weak, fits);
  return { slot: { claim: only }, fits };
}

function matchedLink(claim: Claim): MatchedLink {
  const [first, ...rest] = claim.evaluation.structural as readonly [StructuralEvidence, ...StructuralEvidence[]];
  return {
    status: "matched",
    pandaScoreSeriesId: claim.series.id,
    ...(claim.evaluation.gameId === undefined ? {} : { pandaScoreGameId: claim.evaluation.gameId }),
    steamMatchId: claim.snapshot.steamMatchId,
    association: { method: "inferred", basis: [first, ...rest], supporting: claim.evaluation.weak },
  };
}

function ambiguousLink(seriesId: PandaScoreId, competing: readonly Claim[]): AmbiguousLink {
  const candidates: LinkCandidate[] = competing.map((claim) => ({
    steamMatchId: claim.snapshot.steamMatchId,
    evidence: [...claim.evaluation.structural, ...claim.evaluation.weak],
  }));
  const [first, second, ...rest] = candidates as [LinkCandidate, LinkCandidate, ...LinkCandidate[]];
  return { status: "ambiguous", pandaScoreSeriesId: seriesId, candidates: [first, second, ...rest] };
}
