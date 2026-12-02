// D2KIRO LIVE · modelo de VISTA de la feature (lo que la UI necesita para dibujar una serie).
//
// No es el contrato de dominio: los contratos de esports viven en apps/engine/src/esports/contracts (TSK-272/275) y
// `apps/web` nunca importa de `apps/engine` (invariantes.md, frontera engine ↔ web). El adaptador web consume la
// proyección pública del collector; los fixtures siguen siendo solo una herramienta de prueba, siempre rotulada.

export type Provider = "steam" | "opendota" | "pandascore" | "manual";
export type SeriesStatus = "LIVE" | "SCHEDULED" | "FINISHED" | "POSTPONED";
export type BestOf = 1 | 3 | 5;

/** CROSS_CONFIRMED: 2+ proveedores independientes coinciden. MANUAL_VERIFIED: lo verificó una persona.
 *  PROVIDER_REPORTED: un solo proveedor. REVIEW: hay un candidato en conflicto; NO está confirmada. */
export type Verification = "CROSS_CONFIRMED" | "MANUAL_VERIFIED" | "PROVIDER_REPORTED" | "REVIEW";

export type SeriesFlag = "OVERDUE" | "STALE_LIVE" | "TEAMS_MISSING" | "REVIEW_PENDING" | "LIVE_UNCONFIRMED" | "MAP_INDEX_UNKNOWN";

export type SideIndex = 0 | 1;

export interface Team {
  id: string;
  name: string;
  tag: string;
  /** Solo un logo ya validado por el adaptador de la fuente. Ausente o null: monograma neutro con la sigla. */
  logoUrl?: string | null;
}

export interface Tournament {
  id: string;
  name: string;
}

export interface SourceRef {
  provider: Provider;
  originalId: string;
}

export interface ReviewNote {
  withKey: string;
  codes: string[];
}

export type DraftAction = "ban" | "pick";

export interface DraftStep {
  /** Steam reports picks by side, not a global draft order. null preserves that uncertainty. */
  order: number | null;
  side: SideIndex;
  action: DraftAction;
  hero: string;
  heroId?: number | null;
}

export interface PlayerLine {
  side: SideIndex;
  player: string;
  hero: string;
  heroId?: number | null;
  /** null = el proveedor no reportó el dato (se muestra "—", nunca 0). */
  kills: number | null;
  deaths: number | null;
  assists: number | null;
  gpm: number | null;
  xpm: number | null;
  netWorth: number | null;
}

export type MapStatus = "FINISHED" | "LIVE" | "PENDING" | "UNCONFIRMED";

export interface MapDetail {
  number: number;
  /** False when the source reports the live game but not its ordinal within the series. */
  numberKnown?: boolean;
  status: MapStatus;
  winner: SideIndex | null;
  durationSec: number | null;
  kills: [number, number] | null;
  /** > 0: ventaja del equipo de la izquierda. */
  netWorthLead: number | null;
  /** null = el proveedor no reportó draft. Un draft parcial es válido (draft en curso). */
  draft: DraftStep[] | null;
  draftComplete: boolean;
  players: PlayerLine[] | null;
}

export interface Series {
  id: string;
  status: SeriesStatus;
  tournamentId: string | null;
  teams: [Team | null, Team | null];
  bestOf: BestOf | null;
  scheduledAt: string | null;
  startedAt: string | null;
  score: [number, number] | null;
  currentMap: number | null;
  mapClockSec: number | null;
  verification: Verification;
  sources: SourceRef[];
  review: ReviewNote[];
  flags: SeriesFlag[];
  maps: MapDetail[];
  streamUrl: string | null;
  /** true solo si la fuente sabe qué equipo es Radiant. Si no, los lados se nombran por posición, sin inventarlos. */
  sidesKnown?: boolean;
}

/** synthetic = fixture de prueba; real = proyección autenticada del collector Steam. */
export type DataOrigin = "synthetic" | "real";

export interface LiveSnapshot {
  generatedAt: string;
  origin: DataOrigin;
  tournaments: Tournament[];
  series: Series[];
}

/** Modos de la demostración sintética, para revisar cada estado en pantalla sin red. */
export type SyntheticMode = "ok" | "empty" | "error" | "stale";

/** Qué fuente atiende la página. `real-unavailable` conserva una ruta explícita de indisponibilidad para hosts. */
export type LiveSourceKind = "synthetic" | "real" | "real-unavailable";

export type LiveView = "live" | "upcoming" | "results" | "tournaments";

export type LiveLoadState =
  | { phase: "loading" }
  | { phase: "ready"; data: LiveSnapshot; staleSince: string | null }
  | { phase: "error"; attempts: number }
  | { phase: "unavailable" };

export type LiveTone = "live" | "unconfirmed" | "demo";

export type ShowcaseKind = "live" | "upcoming" | "result";

export interface ShowcaseItem {
  series: Series;
  kind: ShowcaseKind;
  tournament: string;
}

export type ShowcaseState =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "ready"; item: ShowcaseItem; origin: DataOrigin };

export interface SideLabel {
  side: SideIndex;
  text: string;
  glyph: string;
  known: boolean;
}

/** Las palabras que dibujan las piezas compartidas (indicador, mapas, tira de draft). Español en el producto;
 *  la portada pública, que está en inglés, entrega las suyas por contexto. */
export interface LiveLabels {
  toneText: Record<LiveTone, string>;
  toneLabel: Record<LiveTone, string>;
  kindText: Record<ShowcaseKind, string>;
  tbd: string;
  versus: string;
  scoreLabel: (a: number, b: number) => string;
  mapsLabel: string;
  mapWord: string;
  mapWon: (n: number, team: string) => string;
  mapLive: (n: number) => string;
  mapUnconfirmed: (n: number) => string;
  mapPending: (n: number) => string;
  mapNoData: (n: number) => string;
  picksLabel: string;
  picksOf: (team: string) => string;
  matchLabel: (kind: string, a: string, b: string) => string;
  scheduleTbc: string;
}

/** Textos del bloque Showcase. Cada host (portada o producto) entrega los suyos. */
export interface ShowcaseCopy {
  wordmark: string;
  product: string;
  points: readonly string[];
  cta: string;
  demoPill: string;
  demoNote: string;
  availability: string;
  loading: string;
  emptyTitle: string;
  emptyHint: string;
}
