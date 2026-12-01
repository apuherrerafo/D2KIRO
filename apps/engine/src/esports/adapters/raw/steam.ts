// Respuestas CRUDAS sintéticas de Steam GetLiveLeagueGames, como texto. Reproducen la forma observada del proveedor
// con identificadores, nombres y valores inventados (I11): ninguna respuesta real.
import { RAW_DUPLICATE_ABILITIES_JSON, RAW_LARGE_IDS_JSON } from "../../fixtures";

export { RAW_DUPLICATE_ABILITIES_JSON, RAW_LARGE_IDS_JSON };

type Json = Record<string, unknown>;
type SideIndex = 0 | 1;

export function envelope(...games: Json[]): string {
  return JSON.stringify({ result: { games, status: 200 } });
}

export function accountOf(team: SideIndex, slot: number): number {
  return (team === 0 ? 881000 : 882000) + slot;
}

function slots(perSide: number): number[] {
  return Array.from({ length: perSide }, (_, index) => index + 1);
}

export function rosterPlayer(team: number, slot: number, heroId: number, account: number): Json {
  return { account_id: account, name: `synthetic-player-${account}`, hero_id: heroId, team };
}

export function roster(perSide: number, heroesPerSide: number = perSide): Json[] {
  const result: Json[] = [];
  for (const team of [0, 1] as const) {
    for (const slot of slots(perSide)) {
      const hero = slot <= heroesPerSide ? slot + team * 5 : 0;
      result.push(rosterPlayer(team, slot, hero, accountOf(team, slot)));
    }
  }
  return result;
}

export function boardPlayer(team: SideIndex, slot: number, clock: number): Json {
  return {
    player_slot: team === 0 ? slot - 1 : slot + 127,
    account_id: accountOf(team, slot),
    hero_id: slot + team * 5,
    kills: slot,
    death: 6 - slot,
    assists: slot + 1,
    last_hits: slot * 20,
    denies: slot,
    gold: 300 + slot * 10,
    level: 10 + slot,
    gold_per_min: 400 + slot * 20,
    xp_per_min: 450 + slot * 15,
    ultimate_state: 1,
    ultimate_cooldown: 0,
    item0: 100 + slot,
    item1: 200 + slot,
    item2: -1,
    item3: -1,
    item4: -1,
    item5: -1,
    respawn_timer: 0,
    position_x: -1000.5 * slot,
    position_y: 2000 * slot,
    net_worth: 2000 + slot * 500 + clock * 5,
  };
}

export function boardSide(team: SideIndex, perSide: number, clock: number, score: number): Json {
  const first = team === 0 ? 11 : 18;
  return {
    score,
    tower_state: team === 0 ? 2047 : 1800,
    barracks_state: 63,
    picks: slots(perSide).map((slot) => ({ hero_id: slot + team * 5 })),
    bans: Array.from({ length: 7 }, (_, index) => ({ hero_id: first + index })),
    players: slots(perSide).map((slot) => boardPlayer(team, slot, clock)),
  };
}

export function scoreboard(perSide: number, clock: number, radiantScore: number, direScore: number): Json {
  return {
    duration: clock,
    roshan_respawn_timer: 300,
    radiant: boardSide(0, perSide, clock, radiantScore),
    dire: boardSide(1, perSide, clock, direScore),
  };
}

export function teams(): Json {
  return {
    radiant_team: { team_name: "Synthetic Alpha", team_id: 5550001, team_logo: 7001, complete: true },
    dire_team: { team_name: "Synthetic Beta", team_id: 5550002, team_logo: 7002, complete: false },
  };
}

export function game(matchId: number, extra: Json = {}): Json {
  return {
    match_id: matchId,
    league_id: 9990001,
    series_type: 1,
    radiant_series_wins: 0,
    dire_series_wins: 0,
    spectators: 10,
    stream_delay_s: 120,
    ...extra,
  };
}

// F02
export const RAW_F02 = envelope(
  game(7770000001, { lobby_id: 7770000101, ...teams(), players: roster(5), scoreboard: scoreboard(5, 1200, 12, 9) }),
);

// F03: sin scoreboard; sólo tres jugadores tienen héroe.
export const RAW_F03 = envelope(
  game(7770000002, {
    ...teams(),
    players: [
      ...roster(5, 0).slice(2, 5),
      rosterPlayer(0, 1, 1, accountOf(0, 1)),
      rosterPlayer(0, 2, 2, accountOf(0, 2)),
      rosterPlayer(1, 1, 6, accountOf(1, 1)),
    ],
  }),
);

// F04: draft en curso, reloj en 0 y héroe 0 en el scoreboard para quien aún no eligió.
export const RAW_F04 = envelope(
  game(7770000012, {
    players: roster(5, 0),
    scoreboard: {
      duration: 0,
      radiant: { picks: [{ hero_id: 1 }, { hero_id: 2 }], bans: [{ hero_id: 11 }, { hero_id: 12 }] },
      dire: { picks: [{ hero_id: 6 }], bans: [{ hero_id: 18 }] },
    },
  }),
);

// F05: diez héroes en players, sin scoreboard.
export const RAW_F05 = envelope(game(7770000005, { players: roster(5) }));

// F08: equipos sin nombre ni identidad (team_id 0 = sin equipo registrado).
export const RAW_F08 = envelope(
  game(7770000006, {
    radiant_team: { team_id: 0, team_name: "" },
    dire_team: { complete: false },
    players: roster(5, 0),
  }),
);

// F09: observadores (team distinto de 0 y 1) mezclados con participantes.
export const RAW_F09 = envelope(
  game(7770000007, {
    players: [
      rosterPlayer(4, 1, 0, 883001),
      ...roster(5),
      rosterPlayer(2, 2, 0, 883002),
      { name: "synthetic-observer-without-account", hero_id: 0, team: 4 },
    ],
    scoreboard: scoreboard(5, 900, 4, 4),
  }),
);

// F10: un solo jugador por lado.
export const RAW_F10 = envelope(game(7770000008, { players: roster(1), scoreboard: scoreboard(1, 600, 1, 0) }));

// F11: la misma partida en dos adquisiciones.
export const RAW_F11_EARLY = envelope(game(7770000009, { scoreboard: scoreboard(5, 600, 5, 3) }));
export const RAW_F11_LATE = envelope(game(7770000009, { scoreboard: scoreboard(5, 660, 6, 3) }));

// F12: una partida desaparece en la segunda respuesta.
export const RAW_F12_BEFORE = envelope(
  game(7770000010, { scoreboard: scoreboard(5, 1500, 15, 14) }),
  game(7770000011, { scoreboard: scoreboard(5, 300, 1, 0) }),
);
export const RAW_F12_AFTER = envelope(game(7770000011, { scoreboard: scoreboard(5, 330, 1, 0) }));

// F15: un jugador sin telemetría y otro con ceros explícitos.
export const RAW_F15 = envelope(
  game(7770000015, {
    scoreboard: {
      radiant: { players: [{ account_id: 881001 }] },
      dire: {
        players: [
          {
            account_id: 882001,
            kills: 0,
            death: 0,
            assists: 0,
            last_hits: 0,
            denies: 0,
            net_worth: 0,
            gold: 0,
            item0: 0,
            item1: 0,
            item2: 0,
            item3: 0,
            item4: 0,
            item5: 0,
          },
        ],
      },
    },
  }),
);
