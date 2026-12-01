// Adaptadores puros del catálogo PandaScore: texto crudo + hora de adquisición → entidades del contrato y rechazos.
// Equivalencias: un "match" de PandaScore (al mejor de N) es una Series; cada "game" es un Game (un mapa, I03).
// El endpoint de matches no informa lados por mapa: Game.sides se omite.
import { pandaScoreId } from "../contracts";
import type {
  Broadcast,
  BroadcastPlatform,
  Game,
  GameStatus,
  PandaScoreId,
  PandaScoreTeam,
  Series,
  SeriesStatus,
  SeriesTeamResult,
  Tournament,
  UtcTimestamp,
} from "../contracts";
import { parseRawJson } from "./raw-json";
import type { Reject, Rejection } from "./rejection";
import { child, compact, count, duplicatedKeys, externalId, isRecord, flag, nonEmptyList, optionalId, positive, recordItems, records, text, timestamp } from "./values";
import type { Raw } from "./values";

export interface PandaScoreTournamentsAdaptation {
  readonly acquiredAt: UtcTimestamp;
  readonly tournaments: readonly Tournament[];
  readonly rejections: readonly Rejection[];
}

export interface PandaScoreMatchesAdaptation {
  readonly acquiredAt: UtcTimestamp;
  readonly series: readonly Series[];
  readonly games: readonly Game[];
  readonly rejections: readonly Rejection[];
}

// Un estado no listado (por ejemplo postponed o not_played) se informa "unknown": no se interpreta.
const SERIES_STATUS: ReadonlyMap<unknown, SeriesStatus> = new Map<unknown, SeriesStatus>([
  ["not_started", "scheduled"],
  ["running", "running"],
  ["finished", "finished"],
  ["canceled", "canceled"],
]);

const GAME_STATUS: ReadonlyMap<unknown, GameStatus> = new Map<unknown, GameStatus>([
  ["not_started", "not_started"],
  ["running", "running"],
  ["finished", "finished"],
  ["canceled", "canceled"],
]);

function reference(source: Raw, key: string, path: string, reject: Reject): PandaScoreId | undefined {
  const value = optionalId(source, key, path, reject);
  return value === undefined ? undefined : pandaScoreId(value);
}

// Recorre la lista superior y entrega cada registro con id válido y no repetido.
function eachEntity(rawText: string, reject: Reject, build: (record: Raw, id: PandaScoreId, path: string) => void): void {
  const parsed = parseRawJson(rawText);
  if (!parsed.ok) return reject("invalid_json", "$");
  if (!Array.isArray(parsed.value)) return reject("invalid_shape", "$");
  const repeated = duplicatedKeys(parsed.value, (record) => externalId(record.id));
  for (const { record, path } of recordItems(parsed.value, "$", reject)) {
    const id = externalId(record.id);
    if (id === undefined) reject("invalid_id", `${path}.id`);
    else if (repeated.has(id)) reject("duplicate_id", `${path}.id`);
    else {
      build(record, pandaScoreId(id), path);
    }
  }
}

function tournamentOf(record: Raw, id: PandaScoreId, path: string, reject: Reject): Tournament | undefined {
  const name = text(record, "name", path, reject);
  if (name === undefined) return undefined;
  const league = child(record, "league", path, reject);
  const serie = child(record, "serie", path, reject);
  return compact<Tournament>({
    id,
    name,
    leagueId: reference(record, "league_id", path, reject),
    leagueName: league && text(league, "name", `${path}.league`, reject),
    // El contrato admite "la serie o etapa": aquí es la "serie" (edición del evento). tournament.name es la fase.
    stage: serie && text(serie, "full_name", `${path}.serie`, reject),
    providerTier: text(record, "tier", path, reject),
    beginAt: timestamp(record, "begin_at", path, reject),
    endAt: timestamp(record, "end_at", path, reject),
  });
}

export function adaptPandaScoreTournaments(rawText: string, acquiredAt: UtcTimestamp): PandaScoreTournamentsAdaptation {
  const tournaments: Tournament[] = [];
  const rejections: Rejection[] = [];
  const reject: Reject = (code, path) => {
    rejections.push({ code, path });
  };
  eachEntity(rawText, reject, (record, id, path) => {
    const tournament = tournamentOf(record, id, path, reject);
    if (tournament === undefined) reject("invalid_record", path);
    else tournaments.push(tournament);
  });
  return { acquiredAt, tournaments, rejections };
}

function teamsOf(match: Raw, path: string, reject: Reject): readonly PandaScoreTeam[] | undefined {
  const teams: PandaScoreTeam[] = [];
  for (const { record, path: at } of records(match, "opponents", path, reject)) {
    if (record.type !== "Team") {
      reject("unsupported_opponent", at);
      continue;
    }
    const opponent = child(record, "opponent", at, reject);
    if (opponent === undefined) continue;
    const team = compact<PandaScoreTeam>({
      provider: "pandascore",
      externalId: reference(opponent, "id", `${at}.opponent`, reject),
      name: text(opponent, "name", `${at}.opponent`, reject),
    });
    // Sin identificador ni nombre no hay equipo confirmado.
    if (team.externalId !== undefined || team.name !== undefined) teams.push(team);
  }
  return nonEmptyList(teams);
}

// Un marcador incompleto no se informa a medias: se omite el resultado entero.
function resultsOf(match: Raw, path: string, reject: Reject): readonly SeriesTeamResult[] | undefined {
  const results: SeriesTeamResult[] = [];
  for (const { record, path: at } of records(match, "results", path, reject)) {
    const teamId = reference(record, "team_id", at, reject);
    const wins = count(record, "score", at, reject);
    if (teamId !== undefined && wins !== undefined) results.push({ teamId, wins });
  }
  const complete = Array.isArray(match.results) && results.length === match.results.length;
  return complete ? nonEmptyList(results) : undefined;
}

// Contradicciones internas de una serie: dos marcadores para un mismo equipo, o dos oponentes con el mismo id (un solo
// equipo no puede jugar contra sí mismo). La serie entera se rechaza.
// Un mapa que declara pertenecer a OTRA serie (match_id distinto del de su contenedor) también la contradice.
function contradiction(match: Raw, path: string): { code: "duplicate_id" | "inconsistent_reference"; path: string } | undefined {
  const results = Array.isArray(match.results) ? match.results : [];
  if (duplicatedKeys(results, (record) => externalId(record.team_id)).size > 0) return { code: "duplicate_id", path: `${path}.results` };
  const opponents = Array.isArray(match.opponents) ? match.opponents : [];
  const sameTeam = duplicatedKeys(opponents, (record) => (isRecord(record.opponent) ? externalId(record.opponent.id) : undefined));
  if (sameTeam.size > 0) return { code: "duplicate_id", path: `${path}.opponents` };
  // Un marcador de un equipo que no es ninguno de los dos oponentes contradice a la serie.
  const opponentIds = new Set(opponents.flatMap((record) => (isRecord(record) && isRecord(record.opponent) ? [externalId(record.opponent.id)] : [])));
  const strangers = results.some((record) => isRecord(record) && record.team_id !== undefined && record.team_id !== null && !opponentIds.has(externalId(record.team_id)));
  if (strangers) return { code: "inconsistent_reference", path: `${path}.results` };
  const ownId = externalId(match.id);
  const games = Array.isArray(match.games) ? match.games : [];
  const foreign = games.some((game) => isRecord(game) && game.match_id !== undefined && game.match_id !== null && externalId(game.match_id) !== ownId);
  return foreign ? { code: "inconsistent_reference", path: `${path}.games` } : undefined;
}

function gamesOf(match: Raw, seriesId: PandaScoreId, path: string, repeated: ReadonlySet<string>, reject: Reject): Game[] {
  const games: Game[] = [];
  for (const { record, path: at } of records(match, "games", path, reject)) {
    const id = externalId(record.id);
    if (id === undefined) reject("invalid_id", `${at}.id`);
    else if (repeated.has(id)) reject("duplicate_id", `${at}.id`);
    else {
      games.push(
        compact<Game>({
          id: pandaScoreId(id),
          seriesId,
          mapNumber: positive(record, "position", at, reject),
          status: GAME_STATUS.get(record.status) ?? "unknown",
          sides: undefined,
        }),
      );
    }
  }
  return games;
}

// Sólo http(s) sin credenciales embebidas. La URL se entrega tal como llegó.
function webUrl(source: Raw, key: string, path: string, reject: Reject): { url: string; host: string } | undefined {
  const value = text(source, key, path, reject);
  if (value === undefined) return undefined;
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (url && (url.protocol === "https:" || url.protocol === "http:") && url.username === "" && url.password === "") {
    return { url: value, host: url.hostname };
  }
  reject("invalid_url", `${path}.${key}`);
  return undefined;
}

function isHost(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function platformOf(host: string): BroadcastPlatform {
  if (isHost(host, "twitch.tv")) return "twitch";
  if (isHost(host, "youtube.com") || isHost(host, "youtu.be")) return "youtube";
  return "other";
}

function broadcastsOf(match: Raw, path: string, reject: Reject): readonly Broadcast[] | undefined {
  const broadcasts: Broadcast[] = [];
  for (const { record, path: at } of records(match, "streams_list", path, reject)) {
    const main = webUrl(record, "raw_url", at, reject);
    if (main === undefined) continue;
    broadcasts.push(
      compact<Broadcast>({
        url: main.url,
        embedUrl: webUrl(record, "embed_url", at, reject)?.url,
        platform: platformOf(main.host),
        language: text(record, "language", at, reject),
        official: flag(record, "official", at, reject),
        main: flag(record, "main", at, reject),
      }),
    );
  }
  return nonEmptyList(broadcasts);
}

export function adaptPandaScoreMatches(rawText: string, acquiredAt: UtcTimestamp): PandaScoreMatchesAdaptation {
  const series: Series[] = [];
  const games: Game[] = [];
  const rejections: Rejection[] = [];
  const reject: Reject = (code, path) => {
    rejections.push({ code, path });
  };
  // Un mapa repetido en cualquier serie es una contradicción: ninguna de sus apariciones se acepta. Las series que se
  // rechazan enteras no cuentan: sus mapas no existen y no pueden contaminar a otra serie.
  // Sólo cuentan los mapas de series que SÍ se aceptan: id válido y no repetido, y sin contradicciones internas.
  const everyMatch = parseRawJson(rawText);
  const matchList = everyMatch.ok && Array.isArray(everyMatch.value) ? everyMatch.value : [];
  const repeatedSeries = duplicatedKeys(matchList, (match) => externalId(match.id));
  const accepted = (match: unknown): match is Raw => {
    if (!isRecord(match)) return false;
    const id = externalId(match.id);
    return id !== undefined && !repeatedSeries.has(id) && contradiction(match, "$") === undefined;
  };
  const allGames = matchList.flatMap((match) => (accepted(match) && Array.isArray(match.games) ? match.games : []));
  const repeatedGames = duplicatedKeys(allGames, (record) => externalId(record.id));
  eachEntity(rawText, reject, (record, id, path) => {
    // Dos marcadores para un mismo equipo: el proveedor se contradice y la serie entera se rechaza (no se vuelve "sin
    // marcador", que dejaría pasar un vínculo sin poder contrastar el estado).
    const found = contradiction(record, path);
    if (found !== undefined) {
      reject(found.code, found.path);
      return;
    }
    const maps = gamesOf(record, id, path, repeatedGames, reject);
    games.push(...maps);
    series.push(
      compact<Series>({
        id,
        tournamentId: reference(record, "tournament_id", path, reject),
        teams: teamsOf(record, path, reject),
        // number_of_games sólo es un "mejor de" cuando el proveedor lo declara así.
        bestOf: record.match_type === "best_of" ? positive(record, "number_of_games", path, reject) : undefined,
        scheduledAt: timestamp(record, "scheduled_at", path, reject),
        status: SERIES_STATUS.get(record.status) ?? "unknown",
        results: resultsOf(record, path, reject),
        gameIds: nonEmptyList(maps.map((game) => game.id)),
        broadcasts: broadcastsOf(record, path, reject),
      }),
    );
  });
  return { acquiredAt, series, games, rejections };
}
