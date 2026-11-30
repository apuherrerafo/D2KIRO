import type { PandaScoreId, SteamId } from "./ids";

// Un equipo siempre declara su proveedor de origen. Sin nombre o identidad disponible, esos campos se omiten:
// nunca se inventa una identidad a partir de un nombre ausente (I13).

export interface PandaScoreTeam {
  readonly provider: "pandascore";
  readonly externalId?: PandaScoreId;
  readonly name?: string;
}

export interface SteamTeam {
  readonly provider: "steam";
  readonly externalId?: SteamId;
  readonly name?: string;
  // team_logo de Steam puede superar Number.MAX_SAFE_INTEGER: se conserva como string.
  readonly logoId?: string;
  readonly complete?: boolean;
}

export type Team = PandaScoreTeam | SteamTeam;
