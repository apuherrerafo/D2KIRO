import type { PandaScoreId, Provider, SteamId } from "./ids";
import type { UtcTimestamp } from "./timestamp";
// Vínculo entre una serie/mapa de PandaScore y una partida de Steam. No existe un ID común entre proveedores, así que
// el vínculo es una afirmación con evidencia. Este módulo sólo la representa; no implementa matching, normalización
// de nombres, pesos, umbrales ni acceso a proveedores.
//
// Estados (status):
// - matched: hay una partida Steam asociada. `association` dice CÓMO y con qué evidencia:
//     * confirmada por revisión humana explícita (manual_review),
//     * confirmada por una referencia cruzada verificable de un proveedor (provider_cross_reference),
//     * inferida de forma automática y conservadora (inferred). Una inferencia NO es una confirmación.
// - ambiguous: dos o más candidatos competidores; ninguno queda seleccionado.
// - unmatched: no hay evidencia suficiente para asociar.
// Una coincidencia de nombre, hora o liga, sola, nunca justifica una confirmación (I08).
// Evidencia débil: no confirma ni basta por sí sola para inferir.
export interface WeakEvidence {
  readonly kind: "team_name" | "scheduled_time" | "league_name";
  readonly detail: string;
}
// Evidencia estructural: puede sustentar una inferencia automática, pero no es una confirmación.
export interface StructuralEvidence {
  readonly kind: "roster_account_overlap" | "series_game_correspondence";
  readonly detail: string;
}
// Evidencia de una revisión humana explícita.
export interface ManualReviewEvidence {
  readonly kind: "manual_review";
  readonly detail: string;
  readonly reviewedAt: UtcTimestamp;
}
// Evidencia de una referencia cruzada entregada por un proveedor: ese proveedor declara el ID Steam de la partida.
export interface ProviderCrossReferenceEvidence {
  readonly kind: "provider_cross_reference";
  readonly declaredBy: Provider;
  // Sin ID propio: el ID Steam que el proveedor declara es `MatchedLink.steamMatchId` (unica fuente de verdad),
  // asi no puede existir una referencia cruzada que apunte a una partida distinta de la vinculada.
  readonly detail: string;
}
// Evidencia que puede acompañar a un candidato o a un vínculo sin resolver: nunca una confirmación.
export type CandidateEvidence = WeakEvidence | StructuralEvidence;
export type LinkEvidence = CandidateEvidence | ManualReviewEvidence | ProviderCrossReferenceEvidence;
export type NonEmpty<T> = readonly [T, ...T[]];
// Confirmaciones: cada mecanismo exige SU evidencia específica.
export interface ManualReviewConfirmation {
  readonly method: "manual_review";
  readonly evidence: ManualReviewEvidence;
}
export interface ProviderCrossReferenceConfirmation {
  readonly method: "provider_cross_reference";
  readonly evidence: ProviderCrossReferenceEvidence;
}
export type ConfirmedAssociation = ManualReviewConfirmation | ProviderCrossReferenceConfirmation;
// Inferencia automática conservadora: exige al menos una evidencia estructural (`basis`); la evidencia débil sólo
// puede acompañar (`supporting`). La suficiencia de la evidencia la decide el futuro Match Resolver, no este contrato.
export interface InferredAssociation {
  readonly method: "inferred";
  readonly basis: NonEmpty<StructuralEvidence>;
  readonly supporting?: readonly WeakEvidence[];
}
export type MatchAssociation = ConfirmedAssociation | InferredAssociation;
// Candidato competidor: no seleccionado.
export interface LinkCandidate {
  readonly steamMatchId: SteamId;
  readonly evidence: readonly CandidateEvidence[];
}
interface LinkBase {
  readonly pandaScoreSeriesId: PandaScoreId;
  readonly pandaScoreGameId?: PandaScoreId;
}
export interface MatchedLink extends LinkBase {
  readonly status: "matched";
  readonly steamMatchId: SteamId;
  readonly association: MatchAssociation;
}
export interface AmbiguousLink extends LinkBase {
  readonly status: "ambiguous";
  // Dos o más candidatos competidores; ninguno está seleccionado y el vínculo no tiene steamMatchId.
  readonly candidates: readonly [LinkCandidate, LinkCandidate, ...LinkCandidate[]];
}
export interface UnmatchedLink extends LinkBase {
  readonly status: "unmatched";
  // Evidencia insuficiente observada, si existe. Puede estar vacía.
  readonly evidence: readonly CandidateEvidence[];
}
export type ProviderMatchLink = MatchedLink | AmbiguousLink | UnmatchedLink;
