// F14: asociaciones PandaScore-Steam sintéticas. No hay ID común entre proveedores (I02, I08).
// Cubre las variantes válidas: confirmada (revisión manual, referencia cruzada), inferida, ambigua y no encontrada.
import type { AmbiguousLink, MatchedLink, ProviderMatchLink, UnmatchedLink } from "../contracts";
import { pandaScoreId, steamId, utcTimestamp } from "../contracts";
// Dos candidatos ambiguos, ambos sustentados sólo por nombre y hora: ninguno está seleccionado.
export const LINK_AMBIGUOUS_TWO_CANDIDATES: AmbiguousLink = {
  status: "ambiguous",
  pandaScoreSeriesId: pandaScoreId("930003"),
  pandaScoreGameId: pandaScoreId("940102"),
  candidates: [
    {
      steamMatchId: steamId("7770000201"),
      evidence: [
        { kind: "team_name", detail: "synthetic name similarity: Synthetic Alpha" },
        { kind: "scheduled_time", detail: "synthetic start within 10 minutes" },
      ],
    },
    {
      steamMatchId: steamId("7770000202"),
      evidence: [{ kind: "team_name", detail: "synthetic name similarity: Synthetic Alpha" }],
    },
  ],
};
// Candidatos competidores con evidencia estructural: sigue siendo ambiguo, no se elige ninguno.
export const LINK_AMBIGUOUS_STRUCTURAL: AmbiguousLink = {
  status: "ambiguous",
  pandaScoreSeriesId: pandaScoreId("930003"),
  pandaScoreGameId: pandaScoreId("940103"),
  candidates: [
    {
      steamMatchId: steamId("7770000203"),
      evidence: [{ kind: "roster_account_overlap", detail: "synthetic partial roster overlap" }],
    },
    {
      steamMatchId: steamId("7770000204"),
      evidence: [{ kind: "roster_account_overlap", detail: "synthetic partial roster overlap" }],
    },
  ],
};
// No encontrada: sin evidencia suficiente.
export const LINK_UNMATCHED: UnmatchedLink = {
  status: "unmatched",
  pandaScoreSeriesId: pandaScoreId("930002"),
  evidence: [],
};
// No encontrada con evidencia débil observada: tampoco justifica una asociación.
export const LINK_UNMATCHED_WEAK_EVIDENCE: UnmatchedLink = {
  status: "unmatched",
  pandaScoreSeriesId: pandaScoreId("930004"),
  evidence: [{ kind: "league_name", detail: "synthetic league name similarity" }],
};
// Confirmada por revisión humana explícita.
export const LINK_MATCHED_MANUAL: MatchedLink = {
  status: "matched",
  pandaScoreSeriesId: pandaScoreId("930001"),
  pandaScoreGameId: pandaScoreId("940001"),
  steamMatchId: steamId("7770000001"),
  association: {
    method: "manual_review",
    evidence: {
      kind: "manual_review",
      detail: "synthetic reviewer note",
      reviewedAt: utcTimestamp("2030-01-02T12:30:00Z"),
    },
  },
};
// Confirmada por una referencia cruzada verificable de un proveedor.
export const LINK_MATCHED_CROSS_REFERENCE: MatchedLink = {
  status: "matched",
  pandaScoreSeriesId: pandaScoreId("930001"),
  pandaScoreGameId: pandaScoreId("940002"),
  steamMatchId: steamId("7770000301"),
  association: {
    method: "provider_cross_reference",
    evidence: {
      kind: "provider_cross_reference",
      declaredBy: "pandascore",
      detail: "synthetic provider-declared steam match id",
    },
  },
};
// Inferida de forma automática y conservadora: NO es una confirmación humana ni del proveedor.
export const LINK_MATCHED_INFERRED: MatchedLink = {
  status: "matched",
  pandaScoreSeriesId: pandaScoreId("930001"),
  pandaScoreGameId: pandaScoreId("940003"),
  steamMatchId: steamId("7770000302"),
  association: {
    method: "inferred",
    basis: [
      { kind: "roster_account_overlap", detail: "synthetic full roster overlap" },
      { kind: "series_game_correspondence", detail: "synthetic game order consistent with series" },
    ],
    supporting: [{ kind: "team_name", detail: "synthetic name similarity: Synthetic Alpha" }],
  },
};
// Todas las variantes válidas, para F14.
export const LINK_VARIANTS: readonly ProviderMatchLink[] = [
  LINK_MATCHED_MANUAL,
  LINK_MATCHED_CROSS_REFERENCE,
  LINK_MATCHED_INFERRED,
  LINK_AMBIGUOUS_TWO_CANDIDATES,
  LINK_AMBIGUOUS_STRUCTURAL,
  LINK_UNMATCHED,
  LINK_UNMATCHED_WEAK_EVIDENCE,
];
