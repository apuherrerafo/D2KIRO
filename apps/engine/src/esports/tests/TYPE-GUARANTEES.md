# Garantías de tipos del módulo esports (TSK-272)

`bun test` **no verifica tipos**: borra las anotaciones y ejecuta. Las garantías de esta tabla sólo las ejecuta
`tsc --noEmit` del motor (`apps/engine`), que corre en el hook pre-push, en CI y en `delivery-verdict`.
Con `PandaScoreId`, `SteamId` o `HeroId` ensanchados, `bun test src/esports` sigue en verde y `tsc` falla.

Todas las aserciones viven en `tests/type-guarantees.test.ts`. Cada rechazo tiene un control positivo del mismo
campo. Los `@ts-expect-error` de los demás archivos de prueba se conservan como ejemplos de uso, cada uno con su
control positivo. Una garantía nueva exige: aserción, fila aquí y mutación que la ponga en rojo.

Mutación = reemplazo en una copia del contrato (fuera del repositorio) que debe hacer fallar `tsc` en la aserción.

| ID | Invariante | Contrato y campo | Aserción(es) | Ejecuta | Mutación que la pone en rojo |
|---|---|---|---|---|---|
| M1 | I01/I02 | `contracts/ids.ts`: PandaScoreId | `TournamentId`, `SteamNotPanda` | `tsc --noEmit` | `export type PandaScoreId = string & { readonly __provider: "pandascore" };` → `export type PandaScoreId = string;` |
| M14 | I08 | `contracts/provider-match-link.ts`: InferredAssociation.basis (confirmación) | `InferredWithManualBasis` | `tsc --noEmit` | `readonly basis: NonEmpty<StructuralEvidence>;` → `readonly basis: NonEmpty<StructuralEvidence \| ManualReviewEvidence>;` |
| M2 | I01/I02 | `contracts/ids.ts`: SteamId | `SnapshotSteamMatchId` | `tsc --noEmit` | `export type SteamId = string & { readonly __provider: "steam" };` → `export type SteamId = string;` |
| M3 | I02 | `contracts/ids.ts`: marca de SteamId | `SteamNotPanda`, `PandaNotSteam` | `tsc --noEmit` | `readonly __provider: "steam" };` → `readonly __provider: "pandascore" };` |
| M4 | I07 | `contracts/ids.ts`: HeroId | `AssignmentHeroId` | `tsc --noEmit` | `export type HeroId = number & { readonly __heroId: true };` → `export type HeroId = number;` |
| M5 | UtcTimestamp | `contracts/timestamp.ts`: UtcTimestamp | `SnapshotAcquiredAt` | `tsc --noEmit` | `export type UtcTimestamp = string & { readonly __utc: true };` → `export type UtcTimestamp = string;` |
| M6 | DataAvailability | `contracts/data-availability.ts`: StaleAvailability.lastObservedAt opcional | `StaleWithoutObservation` | `tsc --noEmit` | `readonly lastObservedAt: UtcTimestamp;` → `readonly lastObservedAt?: UtcTimestamp;` |
| M7 | I08 | `contracts/provider-match-link.ts`: MatchedLink.association | `MatchedWithoutAssociation` | `tsc --noEmit` | `readonly association: MatchAssociation;` → `readonly association?: MatchAssociation;` |
| M8 | I08 | `contracts/provider-match-link.ts`: InferredAssociation.basis (vacío) | `InferredEmptyBasis` | `tsc --noEmit` | `readonly basis: NonEmpty<StructuralEvidence>;` → `readonly basis: readonly StructuralEvidence[];` |
| M9 | I08 | `contracts/provider-match-link.ts`: InferredAssociation.basis (débil) | `InferredWeakBasis` | `tsc --noEmit` | `readonly basis: NonEmpty<StructuralEvidence>;` → `readonly basis: NonEmpty<CandidateEvidence>;` |
| M10 | I08 | `contracts/provider-match-link.ts`: AmbiguousLink.candidates | `AmbiguousNoCandidates`, `AmbiguousOneCandidate` | `tsc --noEmit` | `readonly candidates: readonly [LinkCandidate, LinkCandidate, ...LinkCandidate[]];` → `readonly candidates: readonly LinkCandidate[];` |
| M11ca | I08 | `contracts/provider-match-link.ts`: LinkCandidate.evidence | `CandidateWithManual` | `tsc --noEmit` | `readonly evidence: readonly CandidateEvidence[];` → `readonly evidence: readonly (CandidateEvidence \| ManualReviewEvidence)[];` |
| M11ua | I08 | `contracts/provider-match-link.ts`: UnmatchedLink.evidence | `UnmatchedWithManual` | `tsc --noEmit` | `readonly evidence: readonly CandidateEvidence[];` → `readonly evidence: readonly (CandidateEvidence \| ManualReviewEvidence)[];` |
| M11cb | I08 | `contracts/provider-match-link.ts`: LinkCandidate.evidence | `CandidateWithCrossReference` | `tsc --noEmit` | `readonly evidence: readonly CandidateEvidence[];` → `readonly evidence: readonly (CandidateEvidence \| ProviderCrossReferenceEvidence)[];` |
| M11ub | I08 | `contracts/provider-match-link.ts`: UnmatchedLink.evidence | `UnmatchedWithCrossReference` | `tsc --noEmit` | `readonly evidence: readonly CandidateEvidence[];` → `readonly evidence: readonly (CandidateEvidence \| ProviderCrossReferenceEvidence)[];` |
| M12 | I08 | `contracts/provider-match-link.ts`: ManualReviewConfirmation.evidence | `ManualWithCrossReference`, `ManualWithWeak` | `tsc --noEmit` | `readonly evidence: ManualReviewEvidence;` → `readonly evidence: ManualReviewEvidence \| ProviderCrossReferenceEvidence \| WeakEvidence;` |
| M13 | I08 | `contracts/provider-match-link.ts`: ProviderCrossReferenceConfirmation.evidence | `CrossReferenceWithManual` | `tsc --noEmit` | `readonly evidence: ProviderCrossReferenceEvidence;` → `readonly evidence: ProviderCrossReferenceEvidence \| ManualReviewEvidence;` |
| F01 | I01/I02 | `contracts/tournament.ts`: Tournament.id | `TournamentId` | `tsc --noEmit` | `readonly id: PandaScoreId;` → `readonly id: string;` |
| F02 | I01/I02 | `contracts/tournament.ts`: Tournament.leagueId | `TournamentLeagueId` | `tsc --noEmit` | `readonly leagueId?: PandaScoreId;` → `readonly leagueId?: string;` |
| F03 | I01/I02 | `contracts/series.ts`: Series.id | `SeriesId` | `tsc --noEmit` | `readonly id: PandaScoreId;` → `readonly id: string;` |
| F04 | I01/I02 | `contracts/series.ts`: Series.tournamentId | `SeriesTournamentId` | `tsc --noEmit` | `readonly tournamentId?: PandaScoreId;` → `readonly tournamentId?: string;` |
| F05 | I01/I02 | `contracts/series.ts`: Series.gameIds | `SeriesGameIds` | `tsc --noEmit` | `readonly gameIds?: readonly PandaScoreId[];` → `readonly gameIds?: readonly string[];` |
| F06 | I01/I02 | `contracts/series.ts`: SeriesTeamResult.teamId | `SeriesResultTeamId` | `tsc --noEmit` | `readonly teamId: PandaScoreId;` → `readonly teamId: string;` |
| F07 | I01/I02 | `contracts/game.ts`: Game.id | `GameId` | `tsc --noEmit` | `readonly id: PandaScoreId;` → `readonly id: string;` |
| F08 | I01/I02 | `contracts/game.ts`: Game.seriesId | `GameSeriesId` | `tsc --noEmit` | `readonly seriesId?: PandaScoreId;` → `readonly seriesId?: string;` |
| F09 | I01/I02 | `contracts/team.ts`: PandaScoreTeam.externalId | `PandaTeamExternalId` | `tsc --noEmit` | `readonly externalId?: PandaScoreId;` → `readonly externalId?: string;` |
| F10 | I01/I02 | `contracts/provider-match-link.ts`: pandaScoreSeriesId de ProviderMatchLink, MatchedLink, AmbiguousLink y UnmatchedLink | `LinkPandaSeriesId`, `MatchedPandaSeriesId`, `AmbiguousPandaSeriesId`, `UnmatchedPandaSeriesId` | `tsc --noEmit` | `readonly pandaScoreSeriesId: PandaScoreId;` → `readonly pandaScoreSeriesId: string;` |
| F11 | I01/I02 | `contracts/provider-match-link.ts`: pandaScoreGameId de ProviderMatchLink y MatchedLink | `LinkPandaGameId`, `MatchedPandaGameId` | `tsc --noEmit` | `readonly pandaScoreGameId?: PandaScoreId;` → `readonly pandaScoreGameId?: string;` |
| F12 | I01/I02 | `contracts/team.ts`: SteamTeam.externalId | `SteamTeamExternalId` | `tsc --noEmit` | `readonly externalId?: SteamId;` → `readonly externalId?: string;` |
| F13 | I01 | `contracts/team.ts`: SteamTeam.logoId | `TeamLogoId` | `tsc --noEmit` | `readonly logoId?: string;` → `readonly logoId?: number;` |
| F14 | I01/I02 | `contracts/live-snapshot.ts`: LiveSnapshot.steamMatchId | `SnapshotSteamMatchId` | `tsc --noEmit` | `readonly steamMatchId: SteamId;` → `readonly steamMatchId: string;` |
| F15 | I01/I02 | `contracts/live-snapshot.ts`: LiveSnapshot.lobbyId | `SnapshotLobbyId` | `tsc --noEmit` | `readonly lobbyId?: SteamId;` → `readonly lobbyId?: string;` |
| F16 | I01/I02 | `contracts/participants.ts`: Participant.accountId | `ParticipantAccountId` | `tsc --noEmit` | `readonly accountId?: AccountId;` → `readonly accountId?: string;` |
| F17 | I01/I02 | `contracts/participants.ts`: Observer.accountId | `ObserverAccountId` | `tsc --noEmit` | `readonly accountId?: AccountId;` → `readonly accountId?: string;` |
| F18 | I01/I02 | `contracts/player-stats.ts`: PlayerStats.accountId | `PlayerStatsAccountId` | `tsc --noEmit` | `readonly accountId?: AccountId;` → `readonly accountId?: string;` |
| F19 | I01/I02 | `contracts/draft.ts`: PlayerHeroAssignment.accountId | `AssignmentAccountId` | `tsc --noEmit` | `readonly accountId?: AccountId;` → `readonly accountId?: string;` |
| F20 | I01/I02 | `contracts/provider-match-link.ts`: MatchedLink.steamMatchId | `MatchedSteamMatchId` | `tsc --noEmit` | `readonly steamMatchId: SteamId;` → `readonly steamMatchId: string;` |
| F21 | I01/I02 | `contracts/provider-match-link.ts`: LinkCandidate.steamMatchId | `CandidateSteamMatchId` | `tsc --noEmit` | `readonly steamMatchId: SteamId;` → `readonly steamMatchId: string;` |
| F22 | I07 | `contracts/draft.ts`: ScoreboardDraft.picks (radiant y dire) | `PicksRadiant`, `PicksDire` | `tsc --noEmit` | `readonly picks?: BySide<readonly HeroId[]>;` → `readonly picks?: BySide<readonly number[]>;` |
| F23 | I07 | `contracts/draft.ts`: ScoreboardDraft.bans (radiant y dire) | `BansRadiant`, `BansDire` | `tsc --noEmit` | `readonly bans?: BySide<readonly HeroId[]>;` → `readonly bans?: BySide<readonly number[]>;` |
| F24 | I07 | `contracts/draft.ts`: PlayerHeroAssignment.heroId | `AssignmentHeroId` | `tsc --noEmit` | `readonly heroId: HeroId;` → `readonly heroId: number;` |
| F25 | I07 | `contracts/player-stats.ts`: PlayerStats.heroId | `PlayerStatsHeroId` | `tsc --noEmit` | `readonly heroId?: HeroId;` → `readonly heroId?: number;` |
| F26 | UtcTimestamp | `contracts/live-snapshot.ts`: LiveSnapshot.acquiredAt | `SnapshotAcquiredAt` | `tsc --noEmit` | `readonly acquiredAt: UtcTimestamp;` → `readonly acquiredAt: string;` |
| F27 | UtcTimestamp | `contracts/series.ts`: Series.scheduledAt | `SeriesScheduledAt` | `tsc --noEmit` | `readonly scheduledAt?: UtcTimestamp;` → `readonly scheduledAt?: string;` |
| F28 | UtcTimestamp | `contracts/tournament.ts`: Tournament.beginAt | `TournamentBeginAt` | `tsc --noEmit` | `readonly beginAt?: UtcTimestamp;` → `readonly beginAt?: string;` |
| F29 | UtcTimestamp | `contracts/tournament.ts`: Tournament.endAt | `TournamentEndAt` | `tsc --noEmit` | `readonly endAt?: UtcTimestamp;` → `readonly endAt?: string;` |
| F30 | UtcTimestamp | `contracts/provider-match-link.ts`: ManualReviewEvidence.reviewedAt | `ReviewedAt` | `tsc --noEmit` | `readonly reviewedAt: UtcTimestamp;` → `readonly reviewedAt: string;` |
| F31 | UtcTimestamp | `contracts/data-availability.ts`: StaleAvailability.lastObservedAt | `StaleLastObservedAt`, `StaleWithPlainString` | `tsc --noEmit` | `readonly lastObservedAt: UtcTimestamp;` → `readonly lastObservedAt: string;` |
| F32 | UtcTimestamp | `contracts/data-availability.ts`: NonStaleAvailability.lastObservedAt | `NonStaleLastObservedAt` | `tsc --noEmit` | `readonly lastObservedAt?: UtcTimestamp;` → `readonly lastObservedAt?: string;` |

## Controles positivos puros

Estos alias comprueban que una forma válida **sigue** compilando; no vigilan un rechazo y por eso no tienen
mutación propia: `AbsentWithoutObservation`, `AmbiguousTwoCandidates`, `CandidateWithStructural`, `CrossReferenceWithOwn`, `InferredStructuralBasis`, `InferredWeakOnlyAsSupporting`, `MatchedWithManual`, `StaleWithObservation`, `UnmatchedWithWeak`, `UnmatchedWithoutEvidence`.

## Fuera de alcance

Los tipos no validan datos externos en ejecución. Sólo `pandaScoreId`, `steamId`, `heroId` y `utcTimestamp`
rechazan valores inválidos, y eso sí lo cubre `bun test`.
