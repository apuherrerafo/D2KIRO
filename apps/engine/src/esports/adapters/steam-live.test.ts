import { describe, expect, test } from "bun:test";
import { AccountId, heroId, utcTimestamp } from "../contracts";
import type { LiveSnapshot } from "../contracts";
import { RAW_DUPLICATE_ABILITIES_JSON, RAW_LARGE_IDS } from "../fixtures";
import * as raw from "./raw/steam";
import { adaptSteamLiveLeagueGames } from "./steam-live";

const AT = utcTimestamp("2030-01-02T12:20:00Z");

function accounts(list: readonly { accountId?: AccountId }[] | undefined) {
  return list?.map((entry) => entry.accountId?.reveal());
}

function adapt(text: string) {
  return adaptSteamLiveLeagueGames(text, AT);
}

function only(text: string): LiveSnapshot {
  const result = adapt(text);
  expect(result.rejections).toEqual([]);
  expect(result.snapshots).toHaveLength(1);
  return result.snapshots[0] as LiveSnapshot;
}

// Una partida con los campos dados; devuelve la instantánea y los rechazos.
function one(fields: Record<string, unknown>) {
  const result = adapt(raw.envelope({ match_id: 7770000099, ...fields }));
  expect(result.snapshots).toHaveLength(1);
  return { game: result.snapshots[0] as LiveSnapshot, rejections: result.rejections };
}

function onePlayer(fields: Record<string, unknown>) {
  const { game, rejections } = one({ scoreboard: { radiant: { players: [fields] } } });
  return { player: game.playerStats?.[0], game, rejections };
}

describe("escenarios mapeados desde crudos", () => {
  test("F02: scoreboard completo", () => {
    const game = only(raw.RAW_F02);
    expect(game).toMatchObject({
      steamMatchId: "7770000001",
      lobbyId: "7770000101",
      acquiredAt: AT,
      availability: { status: "available" },
      gameTimeSeconds: 1200,
      declaredStreamDelaySeconds: 120,
      score: { radiant: 12, dire: 9 },
      towerStateMask: { radiant: 2047, dire: 1800 },
      barracksStateMask: { radiant: 63, dire: 63 },
      roshanRespawnTimerSeconds: 300,
      netWorth: { radiant: 47500, dire: 47500 },
    });
    expect(game.teams?.radiant).toEqual({
      provider: "steam",
      externalId: "5550001" as never,
      name: "Synthetic Alpha",
      logoId: "7001",
      complete: true,
    });
    expect(game.draft?.availability).toEqual({ status: "available" });
    expect(game.draft?.scoreboard?.picks?.dire).toEqual([6, 7, 8, 9, 10].map(heroId));
    expect(game.draft?.scoreboard?.bans?.radiant).toHaveLength(7);
    expect(game.draft?.playerHeroes).toHaveLength(10);
    expect(game.participants).toHaveLength(10);
    expect(game.playerStats).toHaveLength(10);
    expect(game.playerStats?.[0]).toEqual({
      side: "radiant",
      playerSlot: 0,
      accountId: AccountId.from("881001"),
      heroId: heroId(1),
      kills: 1,
      deaths: 5,
      assists: 2,
      lastHits: 20,
      denies: 1,
      level: 11,
      goldPerMin: 420,
      xpPerMin: 465,
      netWorth: 8500,
      gold: 310,
      items: [101, 201, null, null, null, null],
      position: { x: -1000.5, y: 2000 },
      ultimateCooldown: 0,
      respawnTimer: 0,
    });
    const expected = [881000, 882000].flatMap((base) => [1, 2, 3, 4, 5].map((slot) => String(base + slot)));
    for (const list of [game.playerStats, game.participants, game.draft?.playerHeroes]) expect(accounts(list)).toEqual(expected);
    expect("observers" in game).toBe(false);
  });

  test("F03: sin scoreboard no hay reloj, marcador ni estadísticas", () => {
    const game = only(raw.RAW_F03);
    expect(game.availability).toEqual({ status: "partial", reason: "no_scoreboard" });
    expect(game.draft?.availability).toEqual({ status: "partial", reason: "players_array_only" });
    expect(game.draft?.playerHeroes?.map((entry) => entry.heroId)).toEqual([1, 2, 6].map(heroId));
    for (const key of ["gameTimeSeconds", "score", "playerStats", "netWorth", "towerStateMask", "lobbyId"]) {
      expect(key in game).toBe(false);
    }
  });

  test("F04: draft parcial", () => {
    const game = only(raw.RAW_F04);
    expect(game.gameTimeSeconds).toBe(0);
    expect(game.draft).toEqual({
      availability: { status: "partial", reason: "draft_in_progress" },
      scoreboard: {
        picks: { radiant: [1, 2].map(heroId), dire: [heroId(6)] },
        bans: { radiant: [11, 12].map(heroId), dire: [heroId(18)] },
      },
    });
    expect("score" in game).toBe(false);
  });

  test("F05: diez héroes en players sin scoreboard", () => {
    const game = only(raw.RAW_F05);
    expect(game.draft?.playerHeroes?.map((entry) => entry.heroId)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(heroId));
    expect(game.draft && "scoreboard" in game.draft).toBe(false);
  });

  test("F06: identificadores de 64 bits exactos", () => {
    const game = only(raw.RAW_LARGE_IDS_JSON);
    expect(game.lobbyId as string).toBe(RAW_LARGE_IDS.lobbyId);
    expect(game.teams?.radiant?.logoId).toBe(RAW_LARGE_IDS.radiantTeamLogo);
    expect(game.teams?.dire?.logoId).toBe(RAW_LARGE_IDS.direTeamLogo);
  });

  test("F07: las claves abilities duplicadas no afectan al resto", () => {
    const game = only(RAW_DUPLICATE_ABILITIES_JSON);
    expect(game.gameTimeSeconds).toBe(300.5);
    expect(game.score).toEqual({ radiant: 1, dire: 0 });
    expect(JSON.stringify(game)).not.toContain("900");
  });

  test("F08: equipos sin identidad no se inventan", () => {
    const game = only(raw.RAW_F08);
    expect(game.availability).toEqual({ status: "partial", reason: "teams_unknown" });
    expect(game.teams).toEqual({ radiant: { provider: "steam" }, dire: { provider: "steam", complete: false } });
    expect("draft" in game).toBe(false);
  });

  test("F09: observadores separados, sin lado ni estadísticas", () => {
    const game = only(raw.RAW_F09);
    expect(accounts(game.observers)).toEqual(["883001", "883002", undefined]);
    expect(game.participants).toHaveLength(10);
    const observerIds = ["883001", "883002"];
    for (const list of [game.participants, game.playerStats, game.draft?.playerHeroes]) {
      for (const entry of list ?? []) expect(observerIds).not.toContain(entry.accountId?.reveal() as string);
    }
  });

  test("F10: un jugador por lado", () => {
    const game = only(raw.RAW_F10);
    expect(game.availability).toEqual({ status: "partial", reason: "fewer_than_five_players_per_side" });
    expect(game.playerStats).toHaveLength(2);
    expect(game.netWorth).toEqual({ radiant: 5500, dire: 5500 });
  });

  test("F11: dos adquisiciones de la misma partida evolucionan", () => {
    const early = only(raw.RAW_F11_EARLY);
    const late = only(raw.RAW_F11_LATE);
    expect(late.steamMatchId).toBe(early.steamMatchId);
    expect([early.gameTimeSeconds, late.gameTimeSeconds]).toEqual([600, 660]);
    expect(late.score?.radiant).toBe(6);
    expect([early.netWorth?.radiant, late.netWorth?.radiant]).toEqual([32500, 34000]);
  });

  test("F12: la partida desaparecida no se emite ni se declara terminada", () => {
    const before = adapt(raw.RAW_F12_BEFORE);
    const after = adapt(raw.RAW_F12_AFTER);
    expect(before.snapshots.map((game) => game.steamMatchId as string)).toEqual(["7770000010", "7770000011"]);
    expect(after.snapshots.map((game) => game.steamMatchId as string)).toEqual(["7770000011"]);
    expect(after.rejections).toEqual([]);
  });

  test("F15: telemetría ausente no es cero; cero explícito se conserva", () => {
    const [absent, zero] = only(raw.RAW_F15).playerStats ?? [];
    expect(accounts([absent!, zero!])).toEqual(["881001", "882001"]);
    expect(absent).toEqual({ side: "radiant", accountId: AccountId.from("881001") });
    expect(zero).toEqual({
      side: "dire",
      accountId: AccountId.from("882001"),
      kills: 0,
      deaths: 0,
      assists: 0,
      lastHits: 0,
      denies: 0,
      netWorth: 0,
      gold: 0,
      items: [null, null, null, null, null, null],
    });
  });
});

describe("respuesta inservible", () => {
  test.each([
    ["", "invalid_json", "$"],
    ["<html>", "invalid_json", "$"],
    ["[]", "invalid_shape", "$.result"],
    [`{"result":{"status":8}}`, "missing_games", "$.result.games"],
    [`{"result":{"games":{}}}`, "invalid_shape", "$.result.games"],
  ] as const)("%p → %s", (text, code, path) => {
    expect(adapt(text)).toEqual({ acquiredAt: AT, snapshots: [], rejections: [{ code, path }] });
  });

  test("lista vacía es cero partidas, sin rechazo", () => {
    expect(adapt(`{"result":{"games":[]}}`)).toEqual({ acquiredAt: AT, snapshots: [], rejections: [] });
  });

  test("determinista", () => {
    expect(adapt(raw.RAW_F02)).toEqual(adapt(raw.RAW_F02));
  });
});

describe("registro malformado: se rechaza con motivo y el resto se conserva", () => {
  test("partidas sin match_id válido, repetidas o que no son objeto", () => {
    const result = adapt(
      `{"result":{"games":[7,{"match_id":0},{"match_id":-1},{"match_id":"x"},{"match_id":1.5},{"match_id":18446744073709551616},{"match_id":5,"stream_delay_s":1},{"match_id":5,"stream_delay_s":2},{"match_id":6,"stream_delay_s":3}]}}`,
    );
    // Un match_id repetido es una contradicción: ninguna de sus apariciones se acepta.
    expect(result.snapshots.map((game) => [game.steamMatchId as string, game.declaredStreamDelaySeconds])).toEqual([["6", 3]]);
    expect(result.rejections.map((entry) => entry.code)).toEqual([
      "invalid_record",
      "invalid_id",
      "invalid_id",
      "invalid_id",
      "invalid_id",
      "invalid_id",
      "duplicate_id",
      "duplicate_id",
    ]);
  });

  test("match_id de 64 bits se conserva exacto", () => {
    expect(adapt(`{"result":{"games":[{"match_id":18446744073709551001}]}}`).snapshots[0]?.steamMatchId as string).toBe(
      "18446744073709551001",
    );
  });

  test.each([
    [1, 3],
    [2, 5],
  ] as const)("series_type %i es un mejor de %i con el marcador de serie de ambos lados", (type, bestOf) => {
    const { game, rejections } = one({ league_id: 20208, series_type: type, radiant_series_wins: 1, dire_series_wins: 0 });
    expect(rejections).toEqual([]);
    expect([game.leagueId, game.bestOf, game.seriesWins]).toEqual([20208, bestOf, { radiant: 1, dire: 0 }] as never);
  });

  test("sin serie declarada (series_type 0) no hay mejor de N ni marcador, aunque la fuente traiga ceros", () => {
    const { game, rejections } = one({ series_type: 0, radiant_series_wins: 0, dire_series_wins: 0 });
    expect(rejections).toEqual([]);
    expect(["bestOf" in game, "seriesWins" in game]).toEqual([false, false]);
  });

  test("con un solo lado del marcador se conserva el mejor de N y se omite el marcador", () => {
    const { game, rejections } = one({ series_type: 1, radiant_series_wins: 1, dire_series_wins: undefined });
    expect(rejections).toEqual([]);
    expect([game.bestOf, "seriesWins" in game]).toEqual([3, false]);
  });

  test("league_id 0 es sin liga; uno inválido se rechaza y la partida queda sin liga", () => {
    expect("leagueId" in one({ league_id: 0 }).game).toBe(false);
    const invalid = one({ league_id: -5 });
    expect("leagueId" in invalid.game).toBe(false);
    expect(invalid.rejections).toEqual([{ code: "invalid_number", path: "$.result.games[0].league_id" }]);
  });

  test("un series_type desconocido se rechaza y la partida queda sin serie declarada", () => {
    const { game, rejections } = one({ series_type: 3, radiant_series_wins: 1, dire_series_wins: 0 });
    expect(rejections).toEqual([{ code: "invalid_number", path: "$.result.games[0].series_type" }]);
    expect("bestOf" in game || "seriesWins" in game).toBe(false);
  });

  test("héroe 0 es ausencia; héroe inválido se rechaza", () => {
    const { game, rejections } = one({
      players: [
        { team: 0, hero_id: 0 },
        { team: 0, hero_id: -4 },
        { team: 1, hero_id: "7" },
        { team: 1, hero_id: 8 },
      ],
    });
    expect(game.participants).toHaveLength(4);
    expect(game.draft?.playerHeroes).toEqual([{ side: "dire", heroId: heroId(8) }]);
    expect(rejections.map((entry) => entry.code)).toEqual(["invalid_hero_id", "invalid_hero_id"]);
  });

  test("ítems: -1 y 0 son slot vacío; otro negativo invalida el inventario con rechazo", () => {
    const empty = { item0: 7, item1: -1, item2: 0, item3: -1, item4: -1, item5: -1 };
    expect(onePlayer(empty).player?.items).toEqual([7, null, null, null, null, null]);
    expect(onePlayer(empty).rejections).toEqual([]);
    const bad = onePlayer({ ...empty, item3: -2 });
    expect(bad.player).toEqual({ side: "radiant" });
    expect(bad.rejections.map((entry) => entry.code)).toEqual(["invalid_number"]);
  });

  test("picks con héroe 0 no generan lista vacía", () => {
    const { game, rejections } = one({ scoreboard: { radiant: { picks: [{ hero_id: 0 }], bans: [] } } });
    expect("draft" in game).toBe(false);
    expect(rejections).toEqual([]);
  });

  test("team ausente o inválido: ni jugador ni observador", () => {
    const { game, rejections } = one({ players: [{ hero_id: 1 }, { team: -1 }, { team: "0" }, { team: 4 }] });
    expect("participants" in game).toBe(false);
    expect(game.observers).toEqual([{}]);
    expect(rejections.map((entry) => entry.code)).toEqual(Array(3).fill("invalid_team_index"));
  });

  test("cuentas ocultas se omiten; fuera de 32 bits se rechazan", () => {
    const { game, rejections } = one({
      players: [{ team: 0, account_id: 0 }, { team: 0, account_id: 4294967295 }, { team: 1, account_id: 4294967296 }],
    });
    expect(game.participants).toEqual([{ side: "radiant" }, { side: "radiant" }, { side: "dire" }]);
    expect(rejections).toEqual([{ code: "invalid_id", path: "$.result.games[0].players[2].account_id" }]);
  });

  test("estadística inválida se omite, nunca se convierte en 0", () => {
    const { player, rejections } = onePlayer({ kills: -1, death: "2", level: 1.5, gold: null, ultimate_cooldown: -3, assists: 4 });
    expect(player).toEqual({ side: "radiant", assists: 4 });
    expect(rejections.map((entry) => entry.code)).toEqual(Array(4).fill("invalid_number"));
  });

  test("inventario o posición incompletos no se emiten", () => {
    const { player } = onePlayer({ item0: 1, item1: 2, item2: 3, item3: 4, item4: 5, position_x: 10 });
    expect(player).toEqual({ side: "radiant" });
  });

  test("héroe 0 en scoreboard se completa desde players por cuenta y lado", () => {
    const { game } = one({
      players: [
        { team: 0, account_id: 11, hero_id: 3 },
        { team: 1, account_id: 22, hero_id: 4 },
      ],
      scoreboard: {
        radiant: { players: [{ account_id: 11, hero_id: 0 }, { account_id: 22, hero_id: 0 }, { hero_id: 0 }] },
      },
    });
    expect(game.playerStats?.map((player) => player.heroId)).toEqual([heroId(3), undefined, undefined]);
  });

  test("héroe inválido en el scoreboard se rechaza sin sustituirlo por el de players", () => {
    const { game, rejections } = one({
      players: [{ team: 0, account_id: 11, hero_id: 3 }],
      scoreboard: { radiant: { players: [{ account_id: 11, hero_id: -2 }] } },
    });
    expect(game.playerStats?.[0] && "heroId" in game.playerStats[0]).toBe(false);
    expect(rejections.map((entry) => entry.code)).toEqual(["invalid_hero_id"]);
  });

  test("netWorth por lado: sólo con todos los jugadores del lado; admite 0", () => {
    const { game } = one({
      scoreboard: {
        radiant: { players: [{ net_worth: 0 }, { net_worth: 0 }] },
        dire: { players: [{ net_worth: 5 }, {}] },
      },
    });
    expect(game.netWorth).toEqual({ radiant: 0 });
  });

  test("un jugador descartado deja el lado sin netWorth", () => {
    const { game, rejections } = one({ scoreboard: { radiant: { players: [{ net_worth: 5 }, null] } } });
    expect("netWorth" in game).toBe(false);
    expect(rejections.map((entry) => entry.code)).toEqual(["invalid_record"]);
  });

  test("identificadores y textos de equipo inválidos se omiten", () => {
    const { game, rejections } = one({
      lobby_id: "abc",
      radiant_team: { team_id: -5, team_name: 3, team_logo: 0, complete: "yes" },
      dire_team: "x",
    });
    expect("lobbyId" in game).toBe(false);
    expect(game.teams).toEqual({ radiant: { provider: "steam" } });
    expect(rejections.map((entry) => entry.code)).toEqual(["invalid_id", "invalid_id", "invalid_text", "invalid_boolean", "invalid_shape"]);
  });

  test("bloques con forma inesperada no lanzan", () => {
    const { game, rejections } = one({ players: "x", scoreboard: [], stream_delay_s: -1 });
    expect(game.availability).toEqual({ status: "partial", reason: "no_scoreboard" });
    expect(rejections.map((entry) => entry.code).sort()).toEqual(["invalid_number", "invalid_shape", "invalid_shape"]);
  });
});
