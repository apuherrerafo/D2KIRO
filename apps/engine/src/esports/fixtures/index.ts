import {
  DRAFT_PARTIAL,
  PLAYER_STATS_ABSENT,
  PLAYER_STATS_EXPLICIT_ZERO,
  POLL_AFTER_DISAPPEARANCE,
  POLL_BEFORE_DISAPPEARANCE,
  SNAPSHOT_EVOLUTION_EARLY,
  SNAPSHOT_EVOLUTION_LATE,
  SNAPSHOT_FULL_SCOREBOARD,
  SNAPSHOT_NO_SCOREBOARD,
  SNAPSHOT_ONE_PLAYER_PER_SIDE,
  SNAPSHOT_TEAMS_UNKNOWN,
  SNAPSHOT_TEN_HEROES_NO_SCOREBOARD,
  SNAPSHOT_WITH_OBSERVERS,
} from "./steam-live";
import { LINK_VARIANTS } from "./links";
import { BROADCAST_NO_EMBED, SERIES_BO3, SERIES_NO_TEAMS } from "./pandascore";
import { RAW_DUPLICATE_ABILITIES_JSON, RAW_LARGE_IDS_JSON } from "./raw";

export * from "./links";
export * from "./pandascore";
export * from "./raw";
export * from "./steam-live";

export type FixtureId =
  | "F01" | "F02" | "F03" | "F04" | "F05" | "F06" | "F07" | "F08"
  | "F09" | "F10" | "F11" | "F12" | "F13" | "F14" | "F15" | "F16";

export interface FixtureEntry {
  readonly id: FixtureId;
  readonly description: string;
  // Valor(es) principales del escenario; `unknown` porque cada escenario tiene un tipo distinto.
  readonly value: unknown;
}

export const FIXTURE_CATALOG: readonly FixtureEntry[] = [
  { id: "F01", description: "Serie BO3 con tres mapas y marcador 1-0", value: SERIES_BO3 },
  { id: "F02", description: "Partida Steam con scoreboard completo y cinco jugadores por lado", value: SNAPSHOT_FULL_SCOREBOARD },
  { id: "F03", description: "Partida sin scoreboard", value: SNAPSHOT_NO_SCOREBOARD },
  { id: "F04", description: "Draft parcial con picks y bans", value: DRAFT_PARTIAL },
  { id: "F05", description: "Diez héroes seleccionados en players sin scoreboard", value: SNAPSHOT_TEN_HEROES_NO_SCOREBOARD },
  { id: "F06", description: "Identificadores mayores que Number.MAX_SAFE_INTEGER como texto crudo", value: RAW_LARGE_IDS_JSON },
  { id: "F07", description: "JSON crudo con claves abilities duplicadas", value: RAW_DUPLICATE_ABILITIES_JSON },
  { id: "F08", description: "Equipos sin nombre o identidad disponible", value: SNAPSHOT_TEAMS_UNKNOWN },
  { id: "F09", description: "Observadores mezclados con participantes", value: SNAPSHOT_WITH_OBSERVERS },
  { id: "F10", description: "Partida con un jugador por lado", value: SNAPSHOT_ONE_PLAYER_PER_SIDE },
  { id: "F11", description: "Dos snapshots de la misma partida con reloj, marcador y net worth distintos", value: [SNAPSHOT_EVOLUTION_EARLY, SNAPSHOT_EVOLUTION_LATE] },
  { id: "F12", description: "Partida presente en un snapshot y ausente en el siguiente", value: [POLL_BEFORE_DISAPPEARANCE, POLL_AFTER_DISAPPEARANCE] },
  { id: "F13", description: "Serie sin equipos confirmados", value: SERIES_NO_TEAMS },
  { id: "F14", description: "Asociaciones PandaScore-Steam: confirmadas (manual, referencia cruzada), inferida, ambiguas (con dos candidatos) y no encontradas", value: LINK_VARIANTS },
  { id: "F15", description: "Estadísticas ausentes frente a estadísticas explícitamente cero", value: [PLAYER_STATS_ABSENT, PLAYER_STATS_EXPLICIT_ZERO] },
  { id: "F16", description: "Transmisión sin URL de embed", value: BROADCAST_NO_EMBED },
];

// F06 también existe como snapshot normalizado: SNAPSHOT_LARGE_IDS (en steam-live.ts), exportado vía `export *`.
