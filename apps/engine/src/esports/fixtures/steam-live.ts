// Fixtures SINTÉTICOS de telemetría (Steam). Todos los nombres, IDs y valores son inventados (I11).
// Son objetos del dominio normalizado, no respuestas de proveedor ni resultado de un parser.
import type {
  DataAvailability,
  Draft,
  HeroId,
  LiveSnapshot,
  Observer,
  Participant,
  PlayerHeroAssignment,
  PlayerStats,
  Side,
  SteamId,
  SteamTeam,
  UtcTimestamp,
} from "../contracts";
import { AccountId, heroId, steamId, utcTimestamp } from "../contracts";

const ALPHA_STEAM_TEAM: SteamTeam = {
  provider: "steam",
  externalId: steamId("5550001"),
  name: "Synthetic Alpha",
  complete: true,
};

const BETA_STEAM_TEAM: SteamTeam = {
  provider: "steam",
  externalId: steamId("5550002"),
  name: "Synthetic Beta",
  complete: true,
};

const AVAILABLE: DataAvailability = { status: "available" };

// --- Constructores deterministas (sin aleatoriedad, sin reloj del sistema) ---

function accountOf(side: Side, slot: number): AccountId {
  const base = side === "radiant" ? 881000 : 882000;
  return AccountId.from(String(base + slot));
}

// Los héroes seleccionados se construyen con el constructor de dominio (rechaza 0 y valores inválidos).
function heroOf(side: Side, slot: number): HeroId {
  return heroId(side === "radiant" ? slot : slot + 5);
}
function heroes(...ids: readonly number[]): HeroId[] {
  return ids.map((id) => heroId(id));
}

function buildParticipants(perSide: number): Participant[] {
  const sides: Side[] = ["radiant", "dire"];
  const result: Participant[] = [];
  for (const side of sides) {
    for (let slot = 1; slot <= perSide; slot += 1) {
      result.push({ side, accountId: accountOf(side, slot), name: `synthetic-${side}-${slot}` });
    }
  }
  return result;
}

function buildHeroAssignments(perSide: number): PlayerHeroAssignment[] {
  const sides: Side[] = ["radiant", "dire"];
  const result: PlayerHeroAssignment[] = [];
  for (const side of sides) {
    for (let slot = 1; slot <= perSide; slot += 1) {
      result.push({ side, accountId: accountOf(side, slot), heroId: heroOf(side, slot) });
    }
  }
  return result;
}

function buildPlayerStats(perSide: number, clockSeconds: number): PlayerStats[] {
  const sides: Side[] = ["radiant", "dire"];
  const result: PlayerStats[] = [];
  for (const side of sides) {
    for (let slot = 1; slot <= perSide; slot += 1) {
      const netWorth = 2000 + slot * 500 + clockSeconds * 5;
      result.push({
        side,
        playerSlot: side === "radiant" ? slot - 1 : slot + 127,
        accountId: accountOf(side, slot),
        heroId: heroOf(side, slot),
        kills: slot,
        deaths: perSide - slot + 1,
        assists: slot + 1,
        lastHits: slot * 20,
        denies: slot,
        level: 10 + slot,
        goldPerMin: 400 + slot * 20,
        xpPerMin: 450 + slot * 15,
        netWorth,
        gold: 300 + slot * 10,
        items: [100 + slot, 200 + slot, null, null, null, null],
        position: { x: 1000 * slot, y: 2000 * slot },
        ultimateCooldown: 0,
        respawnTimer: 0,
      });
    }
  }
  return result;
}

function sumNetWorth(stats: readonly PlayerStats[], side: Side): number {
  let total = 0;
  for (const player of stats) {
    if (player.side === side && player.netWorth !== undefined) total += player.netWorth;
  }
  return total;
}

// F02: partida con scoreboard completo y cinco jugadores por lado.
const FULL_STATS = buildPlayerStats(5, 1200);

export const SNAPSHOT_FULL_SCOREBOARD: LiveSnapshot = {
  steamMatchId: steamId("7770000001"),
  lobbyId: steamId("7770000101"),
  acquiredAt: utcTimestamp("2030-01-02T12:20:00Z"),
  availability: AVAILABLE,
  gameTimeSeconds: 1200,
  declaredStreamDelaySeconds: 120,
  teams: { radiant: ALPHA_STEAM_TEAM, dire: BETA_STEAM_TEAM },
  score: { radiant: 12, dire: 9 },
  draft: {
    availability: AVAILABLE,
    scoreboard: {
      picks: { radiant: heroes(1, 2, 3, 4, 5), dire: heroes(6, 7, 8, 9, 10) },
      bans: { radiant: heroes(11, 12, 13, 14, 15, 16, 17), dire: heroes(18, 19, 20, 21, 22, 23, 24) },
    },
    playerHeroes: buildHeroAssignments(5),
  },
  participants: buildParticipants(5),
  playerStats: FULL_STATS,
  netWorth: { radiant: sumNetWorth(FULL_STATS, "radiant"), dire: sumNetWorth(FULL_STATS, "dire") },
  towerStateMask: { radiant: 2047, dire: 1800 },
  barracksStateMask: { radiant: 63, dire: 63 },
  roshanRespawnTimerSeconds: 300,
};

// F04: draft parcial con picks y bans (el draft sigue en curso).
export const DRAFT_PARTIAL: Draft = {
  availability: { status: "partial", reason: "draft_in_progress" },
  scoreboard: {
    picks: { radiant: heroes(1, 2), dire: heroes(6) },
    bans: { radiant: heroes(11, 12), dire: heroes(18) },
  },
};

// F03: partida sin scoreboard. Sin reloj, marcador ni estadísticas; sólo participantes y algunos héroes ya elegidos
// (el resto de jugadores no tiene asignación porque la fuente informó héroe 0 = sin seleccionar, I07).
export const SNAPSHOT_NO_SCOREBOARD: LiveSnapshot = {
  steamMatchId: steamId("7770000002"),
  acquiredAt: utcTimestamp("2030-01-02T13:00:00Z"),
  availability: { status: "partial", reason: "no_scoreboard" },
  declaredStreamDelaySeconds: 10,
  teams: { radiant: ALPHA_STEAM_TEAM, dire: BETA_STEAM_TEAM },
  draft: {
    availability: { status: "partial", reason: "players_array_only" },
    playerHeroes: [
      { side: "radiant", accountId: accountOf("radiant", 1), heroId: heroId(1) },
      { side: "radiant", accountId: accountOf("radiant", 2), heroId: heroId(2) },
      { side: "dire", accountId: accountOf("dire", 1), heroId: heroId(6) },
    ],
  },
  participants: buildParticipants(5),
};

// F05: diez héroes seleccionados en players, sin scoreboard.
export const SNAPSHOT_TEN_HEROES_NO_SCOREBOARD: LiveSnapshot = {
  steamMatchId: steamId("7770000005"),
  acquiredAt: utcTimestamp("2030-01-02T14:00:00Z"),
  availability: { status: "partial", reason: "no_scoreboard" },
  draft: {
    availability: { status: "partial", reason: "players_array_only" },
    playerHeroes: buildHeroAssignments(5),
  },
  participants: buildParticipants(5),
};

// F06: identificadores mayores que Number.MAX_SAFE_INTEGER, siempre como string. El texto crudo equivalente está
// en raw.ts (RAW_LARGE_IDS_JSON).
export const SNAPSHOT_LARGE_IDS: LiveSnapshot = {
  steamMatchId: steamId("7770000003"),
  lobbyId: steamId("18446744073709551001"),
  acquiredAt: utcTimestamp("2030-01-02T15:00:00Z"),
  availability: { status: "partial", reason: "no_scoreboard" },
  declaredStreamDelaySeconds: 60,
  teams: {
    radiant: { ...ALPHA_STEAM_TEAM, logoId: "9007199254740993" },
    dire: { ...BETA_STEAM_TEAM, logoId: "9007199254740995" },
  },
};

// F08: equipos sin nombre ni identidad disponible.
export const SNAPSHOT_TEAMS_UNKNOWN: LiveSnapshot = {
  steamMatchId: steamId("7770000006"),
  acquiredAt: utcTimestamp("2030-01-02T16:00:00Z"),
  availability: { status: "partial", reason: "teams_unknown" },
  teams: {
    radiant: { provider: "steam" },
    dire: { provider: "steam", complete: false },
  },
  participants: buildParticipants(5),
};

// F09: observadores mezclados con participantes. Los observadores no tienen lado ni estadísticas (I06).
export const OBSERVERS_SYNTHETIC: readonly Observer[] = [
  { accountId: AccountId.from("883001"), name: "synthetic-observer-1" },
  { accountId: AccountId.from("883002"), name: "synthetic-observer-2" },
  { name: "synthetic-observer-without-account" },
];

export const SNAPSHOT_WITH_OBSERVERS: LiveSnapshot = {
  steamMatchId: steamId("7770000007"),
  acquiredAt: utcTimestamp("2030-01-02T17:00:00Z"),
  availability: AVAILABLE,
  gameTimeSeconds: 900,
  participants: buildParticipants(5),
  observers: OBSERVERS_SYNTHETIC,
  playerStats: buildPlayerStats(5, 900),
};

// F10: un solo jugador por lado.
const ONE_PER_SIDE_STATS = buildPlayerStats(1, 600);

export const SNAPSHOT_ONE_PLAYER_PER_SIDE: LiveSnapshot = {
  steamMatchId: steamId("7770000008"),
  acquiredAt: utcTimestamp("2030-01-02T18:00:00Z"),
  availability: { status: "partial", reason: "fewer_than_five_players_per_side" },
  gameTimeSeconds: 600,
  participants: buildParticipants(1),
  playerStats: ONE_PER_SIDE_STATS,
  netWorth: { radiant: sumNetWorth(ONE_PER_SIDE_STATS, "radiant"), dire: sumNetWorth(ONE_PER_SIDE_STATS, "dire") },
};

// F11: dos snapshots de la misma partida; evolucionan reloj, marcador y patrimonio neto.
const EARLY_STATS = buildPlayerStats(5, 600);
const LATE_STATS = buildPlayerStats(5, 660);

export const SNAPSHOT_EVOLUTION_EARLY: LiveSnapshot = {
  steamMatchId: steamId("7770000009"),
  acquiredAt: utcTimestamp("2030-01-02T19:10:00Z"),
  availability: AVAILABLE,
  gameTimeSeconds: 600,
  score: { radiant: 5, dire: 3 },
  playerStats: EARLY_STATS,
  netWorth: { radiant: sumNetWorth(EARLY_STATS, "radiant"), dire: sumNetWorth(EARLY_STATS, "dire") },
};

export const SNAPSHOT_EVOLUTION_LATE: LiveSnapshot = {
  steamMatchId: steamId("7770000009"),
  acquiredAt: utcTimestamp("2030-01-02T19:11:00Z"),
  availability: AVAILABLE,
  gameTimeSeconds: 660,
  score: { radiant: 6, dire: 3 },
  playerStats: LATE_STATS,
  netWorth: { radiant: sumNetWorth(LATE_STATS, "radiant"), dire: sumNetWorth(LATE_STATS, "dire") },
};

// F12: una partida presente en una respuesta y ausente en la siguiente. Su desaparición no implica que terminó (I10):
// lo único afirmable es que los datos pasan a "stale".
export interface SyntheticPoll {
  readonly acquiredAt: UtcTimestamp;
  readonly games: readonly LiveSnapshot[];
}

const VANISHING_GAME: LiveSnapshot = {
  steamMatchId: steamId("7770000010"),
  acquiredAt: utcTimestamp("2030-01-02T20:00:00Z"),
  availability: AVAILABLE,
  gameTimeSeconds: 1500,
  score: { radiant: 15, dire: 14 },
};

const STAYING_GAME: LiveSnapshot = {
  steamMatchId: steamId("7770000011"),
  acquiredAt: utcTimestamp("2030-01-02T20:00:00Z"),
  availability: AVAILABLE,
  gameTimeSeconds: 300,
  score: { radiant: 1, dire: 0 },
};

export const POLL_BEFORE_DISAPPEARANCE: SyntheticPoll = {
  acquiredAt: utcTimestamp("2030-01-02T20:00:00Z"),
  games: [VANISHING_GAME, STAYING_GAME],
};

export const POLL_AFTER_DISAPPEARANCE: SyntheticPoll = {
  acquiredAt: utcTimestamp("2030-01-02T20:00:30Z"),
  games: [{ ...STAYING_GAME, acquiredAt: utcTimestamp("2030-01-02T20:00:30Z"), gameTimeSeconds: 330 }],
};

// Estado correcto de la partida desaparecida tras la segunda respuesta: datos obsoletos, no "terminada".
export const VANISHED_GAME_AVAILABILITY: DataAvailability = {
  status: "stale",
  reason: "absent_from_latest_response",
  lastObservedAt: utcTimestamp("2030-01-02T20:00:00Z"),
};

export const VANISHED_STEAM_MATCH_ID = VANISHING_GAME.steamMatchId;

// F15: estadísticas ausentes frente a estadísticas explícitamente iguales a cero.
export const PLAYER_STATS_ABSENT: PlayerStats = {
  side: "radiant",
  accountId: accountOf("radiant", 1),
};

export const PLAYER_STATS_EXPLICIT_ZERO: PlayerStats = {
  side: "radiant",
  accountId: accountOf("radiant", 1),
  kills: 0,
  deaths: 0,
  assists: 0,
  lastHits: 0,
  denies: 0,
  netWorth: 0,
  gold: 0,
  items: [null, null, null, null, null, null],
};
