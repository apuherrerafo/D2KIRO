// D2KIRO LIVE · cada palabra de la feature en un solo lugar. Los estados internos (REVIEW, PROVIDER_REPORTED…) no
// cambian: solo cambia lo que se lee. Regla: ningún texto puede hacer que algo no confirmado suene a confirmado; los
// dos niveles firmes son los únicos que usan «confirmada» o «verificada».
import type { LiveLabels, LiveView, Provider, SeriesFlag, Verification } from "./types";

export const ESPORTS_LIVE_PATH = "/esports-live";
export const COACH_PATH = "/simulator";

export function seriesHref(id: string): string {
  return `${ESPORTS_LIVE_PATH}/series/${encodeURIComponent(id)}`;
}

export interface TrustLevel {
  label: string;
  meaning: string;
  firm: boolean;
}

export const TRUST: Record<Verification, TrustLevel> = {
  CROSS_CONFIRMED: { label: "Confirmada · 2+ fuentes", meaning: "Dos o más proveedores independientes coinciden en los identificadores de la serie.", firm: true },
  MANUAL_VERIFIED: { label: "Verificada manualmente", meaning: "Una persona revisó este dato contra una fuente.", firm: true },
  PROVIDER_REPORTED: { label: "Información limitada", meaning: "Un solo proveedor la reporta y ningún otro la corrobora. Puede cambiar o estar incompleta.", firm: false },
  REVIEW: { label: "En revisión · no confirmada", meaning: "Hay otro registro que podría ser la misma serie pero se contradice. No se da por cierta.", firm: false },
};

export const TRUST_ORDER: readonly Verification[] = ["CROSS_CONFIRMED", "MANUAL_VERIFIED", "PROVIDER_REPORTED", "REVIEW"];

export const FLAG_LABEL: Record<SeriesFlag, string> = {
  OVERDUE: "Horario por confirmar: debió empezar y aún no hay resultado",
  STALE_LIVE: "Actualizando: el último dato puede estar viejo",
  TEAMS_MISSING: "Equipos por confirmar: el proveedor no los informó",
  REVIEW_PENDING: "Correspondencia entre proveedores pendiente de revisión",
  LIVE_UNCONFIRMED: "Por confirmar: no hay evidencia suficiente de que esté en juego",
  MAP_INDEX_UNKNOWN: "Número de mapa no informado por la fuente",
};

export const REVIEW_CODE_LABEL: Record<string, string> = {
  HARD_IDS_AND_TIME: "Coinciden ids y hora, pero hay más de un candidato",
  AMBIGUOUS_CANDIDATES: "Candidatos ambiguos",
  NAME_MATCH_NOT_IDENTITY: "Solo coincide el nombre, no la identidad",
  TOURNAMENT_NOT_CORROBORATED: "Torneo no corroborado por ambas fuentes",
  CONTRADICTION: "Los proveedores se contradicen",
};

export const PROVIDER_LABEL: Record<Provider, string> = {
  steam: "Steam",
  opendota: "OpenDota",
  pandascore: "PandaScore",
  manual: "Carga manual",
};

export const VIEW_TABS: ReadonlyArray<{ view: LiveView; label: string }> = [
  { view: "live", label: "En vivo" },
  { view: "upcoming", label: "Próximos" },
  { view: "results", label: "Resultados" },
  { view: "tournaments", label: "Torneos" },
];

export const PAGE_COPY = {
  kicker: "D2KIRO LIVE · beta",
  title: "Dota 2 profesional, en vivo",
  lede: "Marcador, mapas y draft de cada serie en una sola vista, con la procedencia de cada dato a la vista.",
  coachLink: "Volver a COACH",
  tabsLabel: "Secciones de LIVE",
  liveConfirmed: "En vivo",
  liveUnconfirmed: "En juego, sin confirmar",
  liveUnconfirmedHint: "Series que un proveedor ve en juego pero que no están confirmadas o tienen avisos.",
  upcoming: "Próximas series",
  results: "Resultados",
  disputed: "Resultados en revisión",
  disputedHint: "Los proveedores no coinciden: estos resultados no cuentan para el historial.",
  tournaments: "Torneos",
  tournamentFilter: "Torneo",
  allTournaments: "Todos los torneos",
  noLive: "Ahora no hay series en vivo",
  noLiveHint: "Revisa las próximas series o los últimos resultados.",
  noUpcoming: "No hay series programadas para este filtro",
  noResults: "No hay resultados para este filtro",
  noTournaments: "No hay torneos con series en este momento",
  tournamentCounts: (live: number, upcoming: number, done: number) => `${live} en vivo · ${upcoming} próximas · ${done} terminadas`,
  scheduleTbc: "Sin fecha",
} as const;

export const ORIGIN_COPY = {
  syntheticTitle: "Demostración · datos sintéticos",
  syntheticBody: "Equipos, torneos, jugadores y resultados de esta vista son ficticios. Sirven para mostrar cómo se ve LIVE; ninguna serie es real.",
  unavailableTitle: "La fuente real de LIVE no está operativa",
  unavailableBody: "El collector de Steam está apagado o no tiene la configuración de servidor necesaria. No se muestra nada en su lugar para no presentar un ejemplo como si fuera real.",
} as const;

export const STATE_COPY = {
  loading: "Cargando las series…",
  errorTitle: "No se pudo cargar LIVE",
  errorBody: "La fuente de series no respondió. Tus datos de COACH no se ven afectados.",
  retry: "Reintentar",
  attempts: (n: number) => `Intentos: ${n}`,
  staleTitle: "Mostrando la última lectura correcta",
  staleBody: (since: string) => `La última actualización falló. Se muestran los datos leídos el ${since}; pueden estar desactualizados.`,
  emptyTitle: "No hay series para mostrar",
  emptyBody: "La fuente respondió sin series. Vuelve más tarde.",
} as const;

export const SOURCE_SCOPE_COPY = {
  live: "Fuente actual: Steam GetLiveLeagueGames, capturada por el collector de D2KIRO. Incluye únicamente partidas profesionales observadas en este momento; no confirma que una partida ausente haya terminado.",
  upcoming: "Próximas series no disponibles: la fuente actual no publica un calendario verificable. No se muestran horarios estimados.",
  results: "Resultados finalizados no disponibles: la fuente actual no confirma el cierre de una serie. No se convierte una lectura ausente en resultado.",
  tournaments: "Los torneos se identifican por la liga de Valve reportada en las partidas disponibles. El nombre editorial del torneo no está configurado.",
} as const;

export const DETAIL_COPY = {
  pageTitle: "Detalle de la serie",
  back: "Volver a LIVE",
  notFoundTitle: "Serie no encontrada",
  notFoundBody: (id: string) => `No existe una serie con el identificador «${id}» en la lectura actual. Vuelve al listado para elegir otra.`,
  retainedTitle: "No es en vivo: última lectura guardada",
  retainedBody: (minutes: number, ttl: number) => `La fuente ya no lista esta serie. Se muestra la lectura guardada en esta pestaña hace ${minutes} min; se borra a los ${ttl} min o al cerrar la pestaña. El resultado final no está confirmado.`,
  summaryLabel: "Resumen de la serie",
  mapsTitle: "Mapas de la serie",
  mapsTabs: "Mapas",
  mapsMissing: "Sin mapas reportados: la serie aún no empezó o el proveedor no entregó mapas.",
  mapPending: "Mapa pendiente: todavía no hay draft.",
  draftTitle: "Draft: picks y bans",
  draftMissing: "Draft no disponible: ningún proveedor reportó picks y bans de este mapa.",
  draftPartial: "Draft en curso o incompleto: se muestran solo los picks reportados hasta ahora.",
  picks: "Picks",
  bans: "Bans",
  noBans: "Sin bans reportados",
  pendingPick: "Pendiente",
  statsTitle: "Estadísticas",
  statsMissingFinished: "Estadísticas por jugador no disponibles: el proveedor reportó solo el resultado del mapa.",
  statsMissingOpen: "Las estadísticas se publican cuando el mapa termina y un proveedor las reporta.",
  winnerSuffix: " · ganador",
  columns: ["Jugador", "Héroe", "K/D/A", "GPM", "XPM", "Patrimonio"] as const,
  status: "Estado",
  duration: "Duración",
  kills: "Kills",
  goldLead: "Ventaja de oro",
  notReported: "No informada",
  even: "Igualado",
  inProgress: "(en curso)",
  lastReported: "(último valor reportado)",
  stream: "Ver transmisión oficial",
  streamInvalid: "Transmisión no disponible: el enlace registrado no es un destino real.",
  noStream: "Sin transmisión oficial registrada",
  reviewTitle: "Esta serie está en revisión",
  reviewWith: (key: string) => `Posible coincidencia con ${key}`,
  coverageTitle: "Cobertura de datos de esta serie",
  coverageRows: [
    { provider: "steam", label: "Marcador y reloj en vivo (Steam)" },
    { provider: "opendota", label: "Estadísticas de partida (OpenDota)" },
    { provider: "pandascore", label: "Calendario y transmisión (PandaScore)" },
    { provider: "manual", label: "Carga manual" },
  ] as const,
  present: "presente",
  absent: "sin registro",
  syntheticCoverage: "Los picks, bans y estadísticas de esta demostración son datos sintéticos de ejemplo.",
  h2hTitle: "Historial de encuentros",
  h2hUnavailable: "No disponible: falta al menos un equipo.",
  h2hNone: "Sin encuentros previos confirmados entre estos equipos.",
  trustTitle: "Qué significa cada nivel de confianza",
  sources: "Fuentes",
} as const;

export const MAP_STATUS_TEXT = {
  LIVE: "En vivo",
  UNCONFIRMED: "Por confirmar",
  PENDING: "Pendiente",
  FINISHED: "Finalizado",
} as const;

export const STATUS_TEXT = {
  LIVE: "En vivo",
  SCHEDULED: "Programada",
  FINISHED: "Terminada",
  POSTPONED: "Aplazada",
} as const;

export const LIVE_LABELS_ES: LiveLabels = {
  toneText: { live: "EN VIVO", unconfirmed: "EN JUEGO · SIN CONFIRMAR", demo: "EN VIVO · EJEMPLO" },
  toneLabel: {
    live: "Partida en vivo",
    unconfirmed: "Partida vista en juego, sin confirmación suficiente",
    demo: "Ejemplo de partida en vivo con datos sintéticos, no es una partida real",
  },
  kindText: { live: "Serie en curso", upcoming: "Próxima serie", result: "Último resultado" },
  tbd: "Por definir",
  versus: "vs",
  scoreLabel: scoreLabelEs,
  mapsLabel: "Mapas de la serie",
  mapWord: "Mapa",
  mapWon: mapWonEs,
  mapLive: mapLiveEs,
  mapUnconfirmed: mapUnconfirmedEs,
  mapPending: mapPendingEs,
  mapNoData: mapNoDataEs,
  picksLabel: "Picks de la partida",
  picksOf: picksOfEs,
  matchLabel: matchLabelEs,
  scheduleTbc: "Horario por confirmar",
};

function scoreLabelEs(a: number, b: number): string {
  return `Marcador ${a} a ${b}`;
}
function mapWonEs(n: number, team: string): string {
  return `Mapa ${n}: ganó ${team}`;
}
function mapLiveEs(n: number): string {
  return `Mapa ${n}: en vivo`;
}
function mapUnconfirmedEs(n: number): string {
  return `Mapa ${n}: visto en juego, sin confirmar`;
}
function mapPendingEs(n: number): string {
  return `Mapa ${n}: pendiente`;
}
function mapNoDataEs(n: number): string {
  return `Mapa ${n}: sin datos`;
}
function picksOfEs(team: string): string {
  return `Picks de ${team}`;
}
function matchLabelEs(kind: string, a: string, b: string): string {
  return `${kind}: ${a} contra ${b}`;
}

export const MAP_LEGEND = {
  title: "Mapas:",
  left: "ganó el equipo de la izquierda",
  right: "ganó el de la derecha",
  live: "en vivo",
  pending: "pendiente o sin datos",
} as const;
