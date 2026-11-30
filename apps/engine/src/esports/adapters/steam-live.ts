// Adaptador puro de Steam GetLiveLeagueGames: texto crudo + hora de adquisición → LiveSnapshot[] y rechazos.
// No emite estado "en vivo" ni de fin de partida: que una partida deje de aparecer no la termina (I10).
// El contrato no tiene liga, serie ni espectadores: esos campos de la fuente no se leen.
import { steamId } from "../contracts";
import type { BySide, DataAvailability, LiveSnapshot, PlayerStats, SteamTeam, UtcTimestamp } from "../contracts";
import { parseRawJson } from "./raw-json";
import type { Reject, Rejection } from "./rejection";
import { steamDraft } from "./steam-draft";
import type { Boards } from "./steam-draft";
import { steamRoster, steamSideStats } from "./steam-players";
import { amount, child, compact, count, externalId, flag, isRecord, nonEmpty, nonEmptyList, optionalId, recordItems, text } from "./values";
import type { Raw } from "./values";

export interface SteamLiveAdaptation {
  readonly acquiredAt: UtcTimestamp;
  readonly snapshots: readonly LiveSnapshot[];
  readonly rejections: readonly Rejection[];
}

const PLAYERS_PER_SIDE = 5;

function steamTeam(game: Raw, key: "radiant_team" | "dire_team", path: string, reject: Reject): SteamTeam | undefined {
  const team = child(game, key, path, reject);
  if (team === undefined) return undefined;
  const at = `${path}.${key}`;
  const id = optionalId(team, "team_id", at, reject);
  const logo = optionalId(team, "team_logo", at, reject);
  return compact<SteamTeam>({
    provider: "steam",
    externalId: id === undefined ? undefined : steamId(id),
    name: text(team, "team_name", at, reject),
    logoId: logo,
    complete: flag(team, "complete", at, reject),
  });
}

function sideNumbers(boards: Boards | undefined, key: string, path: string, reject: Reject): BySide<number> | undefined {
  if (boards === undefined) return undefined;
  const read = (side: "radiant" | "dire") => {
    const board = boards[side];
    return board && count(board, key, `${path}.${side}`, reject);
  };
  return nonEmpty(compact<BySide<number>>({ radiant: read("radiant"), dire: read("dire") }));
}

function availabilityOf(
  teams: BySide<SteamTeam> | undefined,
  hasScoreboard: boolean,
  stats: readonly PlayerStats[],
): DataAvailability {
  const listed = [teams?.radiant, teams?.dire].filter((team) => team !== undefined);
  if (listed.length > 0 && listed.every((team) => team.name === undefined && team.externalId === undefined)) {
    return { status: "partial", reason: "teams_unknown" };
  }
  if (!hasScoreboard) return { status: "partial", reason: "no_scoreboard" };
  const full = (["radiant", "dire"] as const).every(
    (side) => stats.filter((player) => player.side === side).length >= PLAYERS_PER_SIDE,
  );
  return full ? { status: "available" } : { status: "partial", reason: "fewer_than_five_players_per_side" };
}

function snapshot(game: Raw, matchId: string, acquiredAt: UtcTimestamp, path: string, reject: Reject): LiveSnapshot {
  const lobby = optionalId(game, "lobby_id", path, reject);
  const teams = nonEmpty(
    compact<BySide<SteamTeam>>({
      radiant: steamTeam(game, "radiant_team", path, reject),
      dire: steamTeam(game, "dire_team", path, reject),
    }),
  );
  const roster = steamRoster(game, path, reject);

  const board = child(game, "scoreboard", path, reject);
  const boardPath = `${path}.scoreboard`;
  const boards =
    board &&
    compact<Boards>({
      radiant: child(board, "radiant", boardPath, reject),
      dire: child(board, "dire", boardPath, reject),
    });
  const radiant = boards?.radiant && steamSideStats(boards.radiant, "radiant", roster.playerHeroes, boardPath, reject);
  const dire = boards?.dire && steamSideStats(boards.dire, "dire", roster.playerHeroes, boardPath, reject);
  const stats = [...(radiant?.stats ?? []), ...(dire?.stats ?? [])];

  return compact<LiveSnapshot>({
    steamMatchId: steamId(matchId),
    lobbyId: lobby === undefined ? undefined : steamId(lobby),
    acquiredAt,
    availability: availabilityOf(teams, board !== undefined, stats),
    gameTimeSeconds: board && amount(board, "duration", boardPath, reject),
    declaredStreamDelaySeconds: amount(game, "stream_delay_s", path, reject),
    teams,
    score: sideNumbers(boards, "score", boardPath, reject),
    draft: steamDraft(boards, roster.playerHeroes, boardPath, reject),
    participants: nonEmptyList(roster.participants),
    observers: nonEmptyList(roster.observers),
    playerStats: nonEmptyList(stats),
    netWorth: nonEmpty(compact<BySide<number>>({ radiant: radiant?.netWorth, dire: dire?.netWorth })),
    towerStateMask: sideNumbers(boards, "tower_state", boardPath, reject),
    barracksStateMask: sideNumbers(boards, "barracks_state", boardPath, reject),
    roshanRespawnTimerSeconds: board && amount(board, "roshan_respawn_timer", boardPath, reject),
  });
}

export function adaptSteamLiveLeagueGames(rawText: string, acquiredAt: UtcTimestamp): SteamLiveAdaptation {
  const snapshots: LiveSnapshot[] = [];
  const rejections: Rejection[] = [];
  const reject: Reject = (code, path) => {
    rejections.push({ code, path });
  };
  const done = (): SteamLiveAdaptation => ({ acquiredAt, snapshots, rejections });

  const parsed = parseRawJson(rawText);
  if (!parsed.ok) {
    reject("invalid_json", "$");
    return done();
  }
  const result = isRecord(parsed.value) ? parsed.value.result : undefined;
  if (!isRecord(result)) {
    reject("invalid_shape", "$.result");
    return done();
  }
  const games = result.games;
  // Sin la lista no se puede afirmar que haya cero partidas.
  if (games === undefined || games === null) {
    reject("missing_games", "$.result.games");
    return done();
  }
  if (!Array.isArray(games)) {
    reject("invalid_shape", "$.result.games");
    return done();
  }
  const seen = new Set<string>();
  for (const { record, path } of recordItems(games, "$.result.games", reject)) {
    const matchId = externalId(record.match_id);
    if (matchId === undefined) {
      reject("invalid_id", `${path}.match_id`);
    } else if (seen.has(matchId)) {
      reject("duplicate_id", `${path}.match_id`);
    } else {
      seen.add(matchId);
      snapshots.push(snapshot(record, matchId, acquiredAt, path, reject));
    }
  }
  return done();
}
