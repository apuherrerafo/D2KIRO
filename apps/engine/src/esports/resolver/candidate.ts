// Evaluación de UN candidato PandaScore para UNA partida de Steam. Función pura. No existe un ID común entre
// proveedores, así que el vínculo es una inferencia: los nombres de equipo y el horario son evidencia auxiliar (débil)
// y nunca bastan; hace falta evidencia estructural de que ambos proveedores describen el mismo mapa de la misma serie.
// Cualquier contradicción descarta al candidato.
import type { Game, LiveSnapshot, PandaScoreId, Series, StructuralEvidence, WeakEvidence } from "../contracts";
import { normalizeTeamName } from "./names";

// Un mapa en vivo puede aparecer en Steam antes de la hora programada (lobby de draft) y una serie larga dura horas.
const EARLY_TOLERANCE_MS = 2 * 60 * 60 * 1000;
const LATE_TOLERANCE_MS = 18 * 60 * 60 * 1000;

export interface Evaluation {
  readonly fits: boolean;
  readonly structural: readonly StructuralEvidence[];
  readonly weak: readonly WeakEvidence[];
  readonly gameId?: PandaScoreId;
}

const NO_FIT: Evaluation = { fits: false, structural: [], weak: [] };

export function evaluateCandidate(
  snapshot: LiveSnapshot,
  series: Series,
  games: readonly Game[],
  continuation: { readonly overlap: number } | undefined,
): Evaluation {
  const radiantName = normalizeTeamName(snapshot.teams?.radiant?.name);
  const direName = normalizeTeamName(snapshot.teams?.dire?.name);
  if (radiantName === undefined || direName === undefined || radiantName === direName) return NO_FIT;
  if (series.teams === undefined || series.teams.length !== 2) return NO_FIT;
  const radiantTeam = series.teams.find((team) => normalizeTeamName(team.name) === radiantName);
  const direTeam = series.teams.find((team) => normalizeTeamName(team.name) === direName);
  if (radiantTeam === undefined || direTeam === undefined) return NO_FIT;
  // Dos equipos con el mismo id: la serie se contradice (un equipo no juega contra sí mismo).
  if (radiantTeam.externalId !== undefined && radiantTeam.externalId === direTeam.externalId) return NO_FIT;
  // Un marcador de un tercer equipo contradice a la serie: ninguno de sus resultados es de fiar.
  const ownIds = new Set([radiantTeam.externalId, direTeam.externalId]);
  if ((series.results ?? []).some((result) => !ownIds.has(result.teamId))) return NO_FIT;
  if (series.status === "finished" || series.status === "canceled") return NO_FIT;

  const weak: WeakEvidence[] = [{ kind: "team_name", detail: "both team names equal after normalization" }];
  if (series.scheduledAt !== undefined) {
    const delta = Date.parse(snapshot.acquiredAt) - Date.parse(series.scheduledAt);
    if (delta < -EARLY_TOLERANCE_MS || delta > LATE_TOLERANCE_MS) return NO_FIT;
    weak.push({ kind: "scheduled_time", detail: "acquisition inside the scheduled window" });
  }
  if (snapshot.bestOf !== undefined && series.bestOf !== undefined && snapshot.bestOf !== series.bestOf) return NO_FIT;

  const structural: StructuralEvidence[] = [];
  let gameId: PandaScoreId | undefined;
  const wins = snapshot.seriesWins;
  const bestOf = series.bestOf ?? snapshot.bestOf;
  // BySide no garantiza que vengan los dos lados: sin ambos no hay marcador de serie que comparar.
  if (wins?.radiant !== undefined && wins.dire !== undefined) {
    const total = wins.radiant + wins.dire;
    if (bestOf !== undefined && Math.max(wins.radiant, wins.dire) >= Math.floor(bestOf / 2) + 1) return NO_FIT;
    const radiantWins = resultOf(series, radiantTeam.externalId);
    const direWins = resultOf(series, direTeam.externalId);
    if (radiantWins === "conflict" || direWins === "conflict") return NO_FIT;
    let stateEqual = false;
    let lagging = false;
    if (radiantWins !== undefined && direWins !== undefined) {
      stateEqual = wins.radiant === radiantWins && wins.dire === direWins;
      // PandaScore puede ir un mapa por detrás de Steam: no contradice, pero tampoco prueba nada por sí solo.
      lagging = wins.radiant >= radiantWins && wins.dire >= direWins && total === radiantWins + direWins + 1;
      if (!stateEqual && !lagging) return NO_FIT;
    }
    // Con PandaScore atrasado su mapa "en curso" es el anterior: ni se compara ni se elige mapa.
    if (!lagging) {
      const running = games.filter((game) => game.status === "running");
      // Dos mapas en curso a la vez: el proveedor se contradice y no se sabe cuál es.
      if (running.length > 1) return NO_FIT;
      if (running[0]?.mapNumber !== undefined && running[0].mapNumber !== total + 1) return NO_FIT;
      // El mapa sólo se nombra si es el único candidato coherente: ni cancelados, ni duplicados, ni sin número.
      const current = games.filter((game) => game.mapNumber === total + 1 && game.status !== "canceled");
      const only = current.length === 1 ? current[0] : undefined;
      // Sin el marcador de PandaScore para contrastar el total de serie de Steam no se nombra ningún mapa.
      // Un mapa en curso sin número podría ser el que de verdad se juega: con él no se nombra ningún otro mapa.
      const unnumberedRunning = running.some((game) => game.mapNumber === undefined);
      gameId = stateEqual && !unnumberedRunning && only !== undefined && (only.status === "running" || only.status === "not_started") ? only.id : undefined;
    }
    if (stateEqual && snapshot.bestOf !== undefined && series.bestOf !== undefined) {
      structural.push({
        kind: "series_game_correspondence",
        detail: `best of ${series.bestOf} with series score ${wins.radiant}-${wins.dire} equal on both providers`,
      });
    }
  }
  if (continuation !== undefined) {
    structural.push({
      kind: "roster_account_overlap",
      detail: `${continuation.overlap} players in common with a previously linked match of this series`,
    });
  }
  return { fits: true, structural, weak, ...(gameId === undefined ? {} : { gameId }) };
}

// Una serie con marcadores duplicados nunca llega aquí desde el adaptador (lo rechaza entera, y por eso el resolver
// tampoco puede heredarla por continuidad de plantel); esto protege a quien construya un Series por otro camino.
// "conflict" = el mismo equipo con marcadores distintos: el proveedor se contradice y el candidato se descarta.
function resultOf(series: Series, teamId: PandaScoreId | undefined): number | undefined | "conflict" {
  if (teamId === undefined) return undefined;
  const all = (series.results ?? []).filter((result) => result.teamId === teamId).map((result) => result.wins);
  if (all.some((wins) => wins !== all[0])) return "conflict";
  return all[0];
}
