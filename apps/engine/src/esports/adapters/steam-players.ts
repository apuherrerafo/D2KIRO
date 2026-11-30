// Jugadores de Steam: el array principal (participantes y observadores) y las estadísticas del scoreboard.
// account_id sólo vive en memoria; el nombre del jugador no se lee (no está autorizado emitirlo).
import { steamId } from "../contracts";
import type { ItemSlot, ItemSlots, Observer, Participant, PlayerHeroAssignment, PlayerStats, Side, SteamId } from "../contracts";
import type { Reject } from "./rejection";
import { amount, compact, coordinate, count, optionalHero, records } from "./values";
import type { Raw } from "./values";

// account_id es de 32 bits; 0 y 4294967295 son cuentas ocultas o inexistentes.
const ANONYMOUS_ACCOUNT = 4294967295;

function accountId(source: Raw, path: string, reject: Reject): SteamId | undefined {
  const value = source.account_id;
  if (value === undefined || value === null || value === 0 || value === ANONYMOUS_ACCOUNT) return undefined;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > ANONYMOUS_ACCOUNT) {
    reject("invalid_id", `${path}.account_id`);
    return undefined;
  }
  return steamId(String(value));
}

export interface Roster {
  readonly participants: Participant[];
  readonly observers: Observer[];
  readonly playerHeroes: PlayerHeroAssignment[];
}

// team 0 y 1 son lados; cualquier otro entero es un observador (I06).
export function steamRoster(game: Raw, path: string, reject: Reject): Roster {
  const roster: Roster = { participants: [], observers: [], playerHeroes: [] };
  for (const { record, path: at } of records(game, "players", path, reject)) {
    const team = record.team;
    // Sin team válido no se puede saber si juega u observa: no se adivina.
    if (typeof team !== "number" || !Number.isSafeInteger(team) || team < 0) {
      reject("invalid_team_index", `${at}.team`);
      continue;
    }
    const account = accountId(record, at, reject);
    if (team > 1) {
      roster.observers.push(compact<Observer>({ accountId: account, name: undefined }));
      continue;
    }
    const side: Side = team === 0 ? "radiant" : "dire";
    roster.participants.push(compact<Participant>({ side, accountId: account, name: undefined }));
    const hero = optionalHero(record, "hero_id", at, reject);
    if (hero !== undefined) {
      roster.playerHeroes.push(compact<PlayerHeroAssignment>({ side, accountId: account, heroId: hero }));
    }
  }
  return roster;
}

// Los seis slots se informan juntos: si falta uno o es inválido, no se emite el inventario.
function itemSlots(source: Raw, path: string, reject: Reject): ItemSlots | undefined {
  const slots: ItemSlot[] = [];
  for (let index = 0; index < 6; index += 1) {
    const key = `item${index}`;
    // Slot observado vacío: la fuente real lo entrega como -1 (medido 2026-11-30); 0 es "sin ítem".
    if (source[key] === -1) {
      slots.push(null);
      continue;
    }
    const item = count(source, key, path, reject);
    if (item !== undefined) slots.push(item === 0 ? null : item);
  }
  return slots.length === 6 ? (slots as unknown as ItemSlots) : undefined;
}

function position(source: Raw, path: string, reject: Reject): PlayerStats["position"] {
  const x = coordinate(source, "position_x", path, reject);
  const y = coordinate(source, "position_y", path, reject);
  return x === undefined || y === undefined ? undefined : { x, y };
}

function playerStats(record: Raw, side: Side, heroes: readonly PlayerHeroAssignment[], path: string, reject: Reject): PlayerStats {
  const account = accountId(record, path, reject);
  // Antes de empezar el reloj el scoreboard puede traer hero_id 0 con el pick ya visible en players.
  const listed =
    account === undefined ? undefined : heroes.find((entry) => entry.side === side && entry.accountId === account);
  return compact<PlayerStats>({
    side,
    playerSlot: count(record, "player_slot", path, reject),
    accountId: account,
    heroId: optionalHero(record, "hero_id", path, reject) ?? listed?.heroId,
    kills: count(record, "kills", path, reject),
    deaths: count(record, "death", path, reject),
    assists: count(record, "assists", path, reject),
    lastHits: count(record, "last_hits", path, reject),
    denies: count(record, "denies", path, reject),
    level: count(record, "level", path, reject),
    goldPerMin: count(record, "gold_per_min", path, reject),
    xpPerMin: count(record, "xp_per_min", path, reject),
    netWorth: count(record, "net_worth", path, reject),
    gold: count(record, "gold", path, reject),
    items: itemSlots(record, path, reject),
    position: position(record, path, reject),
    ultimateCooldown: amount(record, "ultimate_cooldown", path, reject),
    respawnTimer: amount(record, "respawn_timer", path, reject),
  });
}

export interface SideStats {
  readonly stats: PlayerStats[];
  // Presente sólo si todos los jugadores de este lado traen net_worth y ninguno se descartó. Admite 0.
  readonly netWorth: number | undefined;
}

export function steamSideStats(
  board: Raw,
  side: Side,
  heroes: readonly PlayerHeroAssignment[],
  path: string,
  reject: Reject,
): SideStats {
  const stats = records(board, "players", `${path}.${side}`, reject).map((entry) =>
    playerStats(entry.record, side, heroes, entry.path, reject),
  );
  const listed = Array.isArray(board.players) ? board.players.length : 0;
  const complete = stats.length > 0 && stats.length === listed && stats.every((player) => player.netWorth !== undefined);
  return { stats, netWorth: complete ? stats.reduce((total, player) => total + (player.netWorth ?? 0), 0) : undefined };
}
