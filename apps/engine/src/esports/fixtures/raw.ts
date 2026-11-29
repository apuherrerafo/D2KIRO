// Fixtures de JSON CRUDO (texto). NO se convierten a objetos JavaScript: un parser convencional perdería el
// segundo `abilities` duplicado y redondearía los enteros mayores que Number.MAX_SAFE_INTEGER.
// Contenido 100% sintético: ninguna respuesta real de proveedor (I11).

// F06: lobby_id y team_logo mayores que Number.MAX_SAFE_INTEGER (9007199254740991), como texto crudo.
export const RAW_LARGE_IDS_JSON = `{"result":{"games":[{"match_id":7770000003,"lobby_id":18446744073709551001,"league_id":9990001,"radiant_team":{"team_name":"Synthetic Alpha","team_id":5550001,"team_logo":9007199254740993,"complete":true},"dire_team":{"team_name":"Synthetic Beta","team_id":5550002,"team_logo":9007199254740995,"complete":true},"players":[],"stream_delay_s":60}]}}`;

export const RAW_LARGE_IDS = {
  lobbyId: "18446744073709551001",
  radiantTeamLogo: "9007199254740993",
  direTeamLogo: "9007199254740995",
} as const;

// F07: el objeto del equipo radiant contiene dos claves `abilities`.
export const RAW_DUPLICATE_ABILITIES_JSON = `{"result":{"games":[{"match_id":7770000004,"scoreboard":{"duration":300.5,"radiant":{"score":1,"abilities":[{"ability_id":9001,"ability_level":1}],"abilities":[{"ability_id":9002,"ability_level":2}],"players":[]},"dire":{"score":0,"players":[]}}}]}}`;

export const RAW_DUPLICATE_ABILITIES = {
  firstAbilityId: 9001,
  secondAbilityId: 9002,
} as const;
