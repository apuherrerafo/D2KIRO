import { describe, expect, test } from "bun:test";
import type {
  AccountId,
  AmbiguousLink,
  DataAvailability,
  Game,
  HeroId,
  LinkCandidate,
  LiveSnapshot,
  ManualReviewEvidence,
  MatchedLink,
  NonStaleAvailability,
  Observer,
  PandaScoreId,
  PandaScoreTeam,
  Participant,
  PlayerHeroAssignment,
  PlayerStats,
  ProviderCrossReferenceEvidence,
  ProviderMatchLink,
  ScoreboardDraft,
  Series,
  SeriesTeamResult,
  SteamId,
  SteamTeam,
  StaleAvailability,
  StructuralEvidence,
  Tournament,
  UnmatchedLink,
  UtcTimestamp,
  WeakEvidence,
} from "../contracts";

// Garantías de tipos de TSK-272. Este archivo se evalúa SOLO con `tsc --noEmit` (compuertas: pre-push, CI y
// delivery-verdict). `bun test` no verifica tipos: el único caso de ejecución de abajo no prueba nada de lo anterior.
// Cada rechazo lleva su control positivo (`Accepts`) del mismo campo, para que un error ajeno no lo satisfaga.
// Tabla garantía → aserción → mutación: ver TYPE-GUARANTEES.md.

type Expect<T extends true> = T;
type Rejects<Value, Target> = [Value] extends [Target] ? false : true;
type Accepts<Value, Target> = [Value] extends [Target] ? true : false;
type All<Checks extends readonly boolean[]> = false extends Checks[number] ? false : true;
type Item<List> = NonNullable<List> extends readonly (infer Element)[] ? Element : never;

// I01 + I02: un campo de ID PandaScore rechaza string plano, number y SteamId, y acepta PandaScoreId.
type PandaField<Field> = All<[Rejects<string, Field>, Rejects<"930001", Field>, Rejects<number, Field>, Rejects<SteamId, Field>, Accepts<PandaScoreId, Field>]>;
// I01 + I02: un campo de ID Steam rechaza string plano, number y PandaScoreId, y acepta SteamId.
type SteamField<Field> = All<[Rejects<string, Field>, Rejects<"7770000001", Field>, Rejects<number, Field>, Rejects<PandaScoreId, Field>, Accepts<SteamId, Field>]>;
// Dato personal: un campo de cuenta sólo acepta el tipo opaco AccountId; ningún string ni ID de entidad.
type AccountField<Field> = All<[Rejects<string, Field>, Rejects<number, Field>, Rejects<SteamId, Field>, Rejects<PandaScoreId, Field>, Accepts<AccountId, Field>]>;
// I07: un campo de héroe rechaza number plano, el literal 0 y string, y acepta HeroId.
type HeroField<Field> = All<[Rejects<number, Field>, Rejects<0, Field>, Rejects<1, Field>, Rejects<string, Field>, Accepts<HeroId, Field>]>;
// UtcTimestamp nominal: rechaza string plano y acepta UtcTimestamp.
type TimestampField<Field> = All<[Rejects<string, Field>, Rejects<"2030-01-02T12:00:00Z", Field>, Accepts<UtcTimestamp, Field>]>;

// --- I01 / I02: IDs PandaScore ---
export type TournamentId = Expect<PandaField<Tournament["id"]>>;
export type TournamentLeagueId = Expect<PandaField<NonNullable<Tournament["leagueId"]>>>;
export type SeriesId = Expect<PandaField<Series["id"]>>;
export type SeriesTournamentId = Expect<PandaField<NonNullable<Series["tournamentId"]>>>;
export type SeriesGameIds = Expect<PandaField<Item<Series["gameIds"]>>>;
export type SeriesResultTeamId = Expect<PandaField<SeriesTeamResult["teamId"]>>;
export type GameId = Expect<PandaField<Game["id"]>>;
export type GameSeriesId = Expect<PandaField<NonNullable<Game["seriesId"]>>>;
export type PandaTeamExternalId = Expect<PandaField<NonNullable<PandaScoreTeam["externalId"]>>>;
export type LinkPandaSeriesId = Expect<PandaField<ProviderMatchLink["pandaScoreSeriesId"]>>;
export type LinkPandaGameId = Expect<PandaField<NonNullable<ProviderMatchLink["pandaScoreGameId"]>>>;
export type MatchedPandaSeriesId = Expect<PandaField<MatchedLink["pandaScoreSeriesId"]>>;
export type MatchedPandaGameId = Expect<PandaField<NonNullable<MatchedLink["pandaScoreGameId"]>>>;
export type AmbiguousPandaSeriesId = Expect<PandaField<AmbiguousLink["pandaScoreSeriesId"]>>;
export type UnmatchedPandaSeriesId = Expect<PandaField<UnmatchedLink["pandaScoreSeriesId"]>>;

// --- I01 / I02: IDs Steam ---
export type SteamTeamExternalId = Expect<SteamField<NonNullable<SteamTeam["externalId"]>>>;
export type SnapshotSteamMatchId = Expect<SteamField<LiveSnapshot["steamMatchId"]>>;
export type SnapshotLobbyId = Expect<SteamField<NonNullable<LiveSnapshot["lobbyId"]>>>;
export type ParticipantAccountId = Expect<AccountField<NonNullable<Participant["accountId"]>>>;
export type ObserverAccountId = Expect<AccountField<NonNullable<Observer["accountId"]>>>;
export type PlayerStatsAccountId = Expect<AccountField<NonNullable<PlayerStats["accountId"]>>>;
export type AssignmentAccountId = Expect<AccountField<NonNullable<PlayerHeroAssignment["accountId"]>>>;
export type MatchedSteamMatchId = Expect<SteamField<MatchedLink["steamMatchId"]>>;
export type CandidateSteamMatchId = Expect<SteamField<LinkCandidate["steamMatchId"]>>;

// --- I01: logoId es string y no number ---
export type TeamLogoId = Expect<All<[Accepts<string, NonNullable<SteamTeam["logoId"]>>, Rejects<number, NonNullable<SteamTeam["logoId"]>>]>>;

// --- I02: los espacios de identidad no se cruzan en ninguna dirección ---
export type SteamNotPanda = Expect<Rejects<SteamId, PandaScoreId>>;
export type PandaNotSteam = Expect<Rejects<PandaScoreId, SteamId>>;

// --- I07: HeroId nominal ---
export type PicksRadiant = Expect<HeroField<Item<NonNullable<ScoreboardDraft["picks"]>["radiant"]>>>;
export type PicksDire = Expect<HeroField<Item<NonNullable<ScoreboardDraft["picks"]>["dire"]>>>;
export type BansRadiant = Expect<HeroField<Item<NonNullable<ScoreboardDraft["bans"]>["radiant"]>>>;
export type BansDire = Expect<HeroField<Item<NonNullable<ScoreboardDraft["bans"]>["dire"]>>>;
export type AssignmentHeroId = Expect<HeroField<PlayerHeroAssignment["heroId"]>>;
export type PlayerStatsHeroId = Expect<HeroField<NonNullable<PlayerStats["heroId"]>>>;

// --- UtcTimestamp nominal ---
export type SnapshotAcquiredAt = Expect<TimestampField<LiveSnapshot["acquiredAt"]>>;
export type SeriesScheduledAt = Expect<TimestampField<NonNullable<Series["scheduledAt"]>>>;
export type TournamentBeginAt = Expect<TimestampField<NonNullable<Tournament["beginAt"]>>>;
export type TournamentEndAt = Expect<TimestampField<NonNullable<Tournament["endAt"]>>>;
export type ReviewedAt = Expect<TimestampField<ManualReviewEvidence["reviewedAt"]>>;
export type StaleLastObservedAt = Expect<TimestampField<StaleAvailability["lastObservedAt"]>>;
export type NonStaleLastObservedAt = Expect<TimestampField<NonNullable<NonStaleAvailability["lastObservedAt"]>>>;

// --- DataAvailability: stale exige lastObservedAt ---
export type StaleWithoutObservation = Expect<Rejects<{ status: "stale" }, DataAvailability>>;
export type StaleWithObservation = Expect<Accepts<{ status: "stale"; lastObservedAt: UtcTimestamp }, DataAvailability>>;
export type StaleWithPlainString = Expect<Rejects<{ status: "stale"; lastObservedAt: string }, DataAvailability>>;
export type AbsentWithoutObservation = Expect<Accepts<{ status: "absent" }, DataAvailability>>;

// --- I08: evidencia de vínculos ---
type Panda = PandaScoreId;
type Steam = SteamId;
type Structural = StructuralEvidence;
type Weak = WeakEvidence;
type Manual = ManualReviewEvidence;
type CrossReference = ProviderCrossReferenceEvidence;
type MatchedWith<Association> = { status: "matched"; pandaScoreSeriesId: Panda; steamMatchId: Steam; association: Association };

// matched exige association.
export type MatchedWithoutAssociation = Expect<Rejects<{ status: "matched"; pandaScoreSeriesId: Panda; steamMatchId: Steam }, ProviderMatchLink>>;
export type MatchedWithManual = Expect<Accepts<MatchedWith<{ method: "manual_review"; evidence: Manual }>, ProviderMatchLink>>;
// basis vacío o con evidencia débil no basta para inferir.
export type InferredEmptyBasis = Expect<Rejects<MatchedWith<{ method: "inferred"; basis: [] }>, ProviderMatchLink>>;
export type InferredWeakBasis = Expect<Rejects<MatchedWith<{ method: "inferred"; basis: [Weak] }>, ProviderMatchLink>>;
export type InferredStructuralBasis = Expect<Accepts<MatchedWith<{ method: "inferred"; basis: [Structural] }>, ProviderMatchLink>>;
export type InferredWeakOnlyAsSupporting = Expect<Accepts<MatchedWith<{ method: "inferred"; basis: [Structural]; supporting: [Weak] }>, ProviderMatchLink>>;
// cada método exige su propia evidencia.
export type ManualWithCrossReference = Expect<Rejects<MatchedWith<{ method: "manual_review"; evidence: CrossReference }>, ProviderMatchLink>>;
export type ManualWithWeak = Expect<Rejects<MatchedWith<{ method: "manual_review"; evidence: Weak }>, ProviderMatchLink>>;
export type CrossReferenceWithManual = Expect<Rejects<MatchedWith<{ method: "provider_cross_reference"; evidence: Manual }>, ProviderMatchLink>>;
export type CrossReferenceWithOwn = Expect<Accepts<MatchedWith<{ method: "provider_cross_reference"; evidence: CrossReference }>, ProviderMatchLink>>;
// una inferencia no puede disfrazarse de confirmación.
export type InferredWithManualBasis = Expect<Rejects<MatchedWith<{ method: "inferred"; basis: [Manual] }>, ProviderMatchLink>>;
// unmatched y candidatos no admiten evidencia de confirmación (manual_review ni provider_cross_reference).
export type UnmatchedWithManual = Expect<Rejects<{ status: "unmatched"; pandaScoreSeriesId: Panda; evidence: [Manual] }, ProviderMatchLink>>;
export type UnmatchedWithCrossReference = Expect<Rejects<{ status: "unmatched"; pandaScoreSeriesId: Panda; evidence: [CrossReference] }, ProviderMatchLink>>;
export type UnmatchedWithWeak = Expect<Accepts<{ status: "unmatched"; pandaScoreSeriesId: Panda; evidence: [Weak] }, ProviderMatchLink>>;
export type UnmatchedWithoutEvidence = Expect<Accepts<{ status: "unmatched"; pandaScoreSeriesId: Panda; evidence: [] }, ProviderMatchLink>>;
export type CandidateWithManual = Expect<Rejects<{ steamMatchId: Steam; evidence: [Manual] }, LinkCandidate>>;
export type CandidateWithCrossReference = Expect<Rejects<{ steamMatchId: Steam; evidence: [CrossReference] }, LinkCandidate>>;
export type CandidateWithStructural = Expect<Accepts<{ steamMatchId: Steam; evidence: [Structural] }, LinkCandidate>>;
// ambiguous exige al menos dos candidatos.
type Candidate = { steamMatchId: Steam; evidence: [Weak] };
export type AmbiguousNoCandidates = Expect<Rejects<{ status: "ambiguous"; pandaScoreSeriesId: Panda; candidates: [] }, ProviderMatchLink>>;
export type AmbiguousOneCandidate = Expect<Rejects<{ status: "ambiguous"; pandaScoreSeriesId: Panda; candidates: [Candidate] }, ProviderMatchLink>>;
export type AmbiguousTwoCandidates = Expect<Accepts<{ status: "ambiguous"; pandaScoreSeriesId: Panda; candidates: [Candidate, Candidate] }, ProviderMatchLink>>;

describe("garantías de tipos (verificadas por tsc, no por bun test)", () => {
  test("este archivo existe para tsc: bun test no evalúa los alias de arriba", () => {
    // Sólo deja constancia en ejecución; la garantía real es `tsc --noEmit` (ver TYPE-GUARANTEES.md).
    expect(true).toBe(true);
  });
});
