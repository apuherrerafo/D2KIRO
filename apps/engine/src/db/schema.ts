import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, real, primaryKey, uniqueIndex } from "drizzle-orm/sqlite-core";

export const heroes = sqliteTable("heroes", {
  id: integer("id").primaryKey(),
  name: text("name").notNull(),
  localizedName: text("localized_name").notNull(),
  imgUrl: text("img_url").notNull(),
  primaryAttr: text("primary_attr").notNull(),
  attackType: text("attack_type").notNull(),
  roles: text("roles", { mode: "json" }).$type<string[]>().notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const heroPatchStats = sqliteTable(
  "hero_patch_stats",
  {
    heroId: integer("hero_id")
      .notNull()
      .references(() => heroes.id),
    patch: text("patch").notNull(),
    bracket: text("bracket").notNull(),
    picks: integer("picks").notNull(),
    wins: integer("wins").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.heroId, table.patch, table.bracket] })],
);

export const heroMatchups = sqliteTable(
  "hero_matchups",
  {
    heroId: integer("hero_id")
      .notNull()
      .references(() => heroes.id),
    vsHeroId: integer("vs_hero_id")
      .notNull()
      .references(() => heroes.id),
    games: integer("games").notNull(),
    wins: integer("wins").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.heroId, table.vsHeroId] })],
);

export const metaSync = sqliteTable(
  "meta_sync",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    source: text("source").notNull(),
    startedAt: text("started_at").notNull(),
    finishedAt: text("finished_at"),
    status: text("status").notNull().$type<"running" | "ok" | "failed">(),
    rowsWritten: integer("rows_written").notNull().default(0),
    error: text("error"),
  },
  // P0-05F (migración 0012): a lo sumo UN sync `running`. Es la garantía real contra ingestas concurrentes.
  (table) => [uniqueIndex("meta_sync_one_running").on(table.status).where(sql`${table.status} = 'running'`)],
);

// P0-05F: bookkeeping de cada corrida de sync, en tabla propia (1:1 con `meta_sync.id`) para no tocar
// `meta_sync` -- lectores y bases viejas siguen funcionando sin la columna nueva.
//  - owner_id + heartbeat_at: distinguen un sync ACTIVO de uno huérfano (el proceso murió y la fila
//    quedó en `running` para siempre, bloqueando el refresco automático).
//  - patch_label / patch_verified / patch_basis: la FECHA de sync (meta_sync.finished_at) y el PARCHE son
//    cosas distintas. OpenDota no reporta parche: el rótulo lo pone el proyecto y NUNCA cuenta como
//    verificado salvo evidencia explícita.
//  - quality_report: JSON con conteos y resultado de los quality gates de esa corrida.
export const metaSyncRun = sqliteTable("meta_sync_run", {
  syncId: integer("sync_id")
    .primaryKey()
    .references(() => metaSync.id),
  ownerId: text("owner_id").notNull(),
  heartbeatAt: text("heartbeat_at").notNull(),
  patchLabel: text("patch_label"),
  patchVerified: integer("patch_verified").notNull().default(0),
  patchBasis: text("patch_basis"),
  qualityReport: text("quality_report"),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// Fase 5 (TSK-094, SPEC.md §12.7): primera cuenta real del proyecto. Steam32 como PK, sin id
// sustituto. `personal_baseline_winrate` migra acá desde `settings` (migración 0005) -- nace
// `null` porque esa clave nunca se escribió realmente (hallazgo real de /blueprint, §12.15-E).
export const accounts = sqliteTable("accounts", {
  steamAccountId: integer("steam_account_id").primaryKey(),
  personalBaselineWinrate: real("personal_baseline_winrate"),
  createdAt: text("created_at").notNull(),
});

// Identity lifecycle: email activation establishes a public account; linking Steam establishes
// the session identity; a separate, revocable grant opens Draft Copilot.  None of these tables
// stores a SteamID64 or a raw email/invitation token.
export const identityMembers = sqliteTable("identity_members", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  status: text("status").notNull().$type<"pending" | "activated" | "deleted">(),
  createdAt: integer("created_at").notNull(),
  activatedAt: integer("activated_at"),
  steamAccountId: integer("steam_account_id").unique().references(() => accounts.steamAccountId),
  unsubscribedAt: integer("unsubscribed_at"),
  purgeAfter: integer("purge_after"),
});

export const identityTokens = sqliteTable("identity_tokens", {
  hash: text("hash").primaryKey(),
  memberId: text("member_id").notNull().references(() => identityMembers.id),
  purpose: text("purpose").notNull().$type<"activation" | "recovery">(),
  expiresAt: integer("expires_at").notNull(),
  usedAt: integer("used_at"),
  revokedAt: integer("revoked_at"),
  createdAt: integer("created_at").notNull(),
});

export const draftInvitations = sqliteTable("draft_invitations", {
  id: text("id").primaryKey(),
  memberId: text("member_id").notNull().references(() => identityMembers.id),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  usedAt: integer("used_at"),
  revokedAt: integer("revoked_at"),
});

export const draftAccessGrants = sqliteTable("draft_access_grants", {
  memberId: text("member_id").primaryKey().references(() => identityMembers.id),
  invitationId: text("invitation_id").notNull().unique().references(() => draftInvitations.id),
  grantedAt: integer("granted_at").notNull(),
  revokedAt: integer("revoked_at"),
});

// Fase 1b (TSK-017, SPEC.md §9.4): hasta 5 héroes de comodidad del usuario local. `steam_account_id`
// y `personal_baseline_winrate` vivían como filas de `settings` -- migradas a `accounts` en Fase 5
// (migración 0005).
// Fase 5 (TSK-095, SPEC.md §12.7): PK compuesta `(accountId, heroId)` -- un pool por cuenta, no un
// solo pool global (migración 0006, tabla-nueva/copiar/drop/rename porque SQLite no soporta ALTER
// TABLE para cambiar una PK).
export const heroPool = sqliteTable(
  "hero_pool",
  {
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.steamAccountId),
    heroId: integer("hero_id")
      .notNull()
      .references(() => heroes.id),
    source: text("source").notNull().$type<"manual" | "calculated">(),
    personalWinrate: real("personal_winrate"),
    personalGames: integer("personal_games").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.accountId, table.heroId] })],
);

export const teamGroups = sqliteTable("team_groups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id").references(() => accounts.steamAccountId),
  name: text("name").notNull(),
  partySize: integer("party_size").notNull().$type<1 | 2 | 3 | 5>(),
  updatedAt: text("updated_at").notNull(),
});

export const teamMembers = sqliteTable("team_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  teamGroupId: integer("team_group_id")
    .notNull()
    .references(() => teamGroups.id),
  // Display order in the editor ONLY. It is never a position: see `position`.
  slot: integer("slot").notNull(),
  // The player's usual position (1..5), an explicit fact the user confirmed. NULL = never confirmed (legacy rows,
  // or a companion nobody placed): such a member is never given a position, so their pool is never applied.
  position: integer("position").$type<1 | 2 | 3 | 4 | 5>(),
  name: text("name").notNull(),
  heroPool: text("hero_pool", { mode: "json" }).$type<number[]>().notNull(),
  updatedAt: text("updated_at").notNull(),
});

// Hero Pools V2 (F2): one pool per (member, position). A pool belongs to the person (`team_members.id`) AND the seat it
// was written for, so changing a match position activates THAT seat's pool and never borrows another one. `version` is
// a per-pool counter for compare-and-set writes (a stale tab can't overwrite a newer pool). An empty `hero_pool` is an
// explicit "no pool for this seat" and shadows the legacy `team_members.hero_pool`, which stays untouched.
export const teamMemberPositionPools = sqliteTable(
  "team_member_position_pools",
  {
    memberId: integer("member_id").notNull().references(() => teamMembers.id),
    position: integer("position").$type<1 | 2 | 3 | 4 | 5>().notNull(),
    heroPool: text("hero_pool", { mode: "json" }).$type<number[]>().notNull(),
    version: integer("version").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.memberId, table.position] })],
);

// TSK-050: inbox append-only de reportes de QA manual -- `draftState`/`suggestions` quedan sin
// `$type<...>()` a propósito, ese contrato vive en apps/web y cambia con cada fase; tipar acá
// acoplaría el motor a mantenerlo sincronizado sin necesidad real.
export const draftFeedback = sqliteTable("draft_feedback", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id").notNull(),
  comment: text("comment").notNull(),
  draftState: text("draft_state", { mode: "json" }).notNull(),
  suggestions: text("suggestions", { mode: "json" }),
  createdAt: text("created_at").notNull(),
});

// MVP Player Feedback: feedback granular por recomendación individual (thumbs up/down)
export const recommendationFeedback = sqliteTable("recommendation_feedback", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: text("session_id").notNull(),
  heroId: integer("hero_id").notNull(),
  targetPosition: integer("target_position"),
  rating: text("rating").notNull().$type<"positive" | "negative">(),
  reason: text("reason").$type<
    | "wrong_position"
    | "poor_hero"
    | "questionable_counter"
    | "unclear_explanation"
    | "not_useful"
    | "other"
  >(),
  comment: text("comment"),
  stateIdentity: text("state_identity"),
  rulesetId: text("ruleset_id"),
  rulesetVersion: text("ruleset_version"),
  accountId: integer("account_id").references(() => accounts.steamAccountId),
  createdAt: text("created_at").notNull(),
});


// TSK-219: enlace de Dota GSI -> Railway. Un `.cfg` instalado una vez POSTea a
// `/api/live/gsi/<liveId>` con un token propio del enlace. Sólo se guarda el HASH del token (nunca el
// token), el dueño es la cuenta autenticada que lo generó -- jamás una identidad del cuerpo GSI.
// Tiempos en ms epoch: se comparan contra el reloj inyectado, no se muestran crudos. Una fila por cuenta
// como máximo: rotar o revocar BORRA la fila anterior (el `.cfg` viejo deja de autenticar al instante).
export const liveGsiLinks = sqliteTable("live_gsi_links", {
  liveId: text("live_id").primaryKey(),
  accountId: integer("account_id")
    .notNull()
    .references(() => accounts.steamAccountId),
  tokenHash: text("token_hash").notNull(),
  sessionId: text("session_id").notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

// D2KIRO LIVE R06-E: public professional telemetry only. Account IDs and raw provider responses are deliberately
// absent; snapshots are append-only observations, never a claim that a missing match has ended.
export const esportsMatches = sqliteTable("esports_matches", {
  steamMatchId: text("steam_match_id").primaryKey(),
  leagueId: integer("league_id").notNull(),
  firstObservedAt: text("first_observed_at").notNull(),
  lastObservedAt: text("last_observed_at").notNull(),
});

export const esportsSnapshots = sqliteTable("esports_snapshots", {
  steamMatchId: text("steam_match_id").notNull().references(() => esportsMatches.steamMatchId),
  acquiredAt: text("acquired_at").notNull(),
  gameTimeSeconds: real("game_time_seconds"),
  radiantScore: integer("radiant_score"),
  direScore: integer("dire_score"),
  radiantNetWorth: integer("radiant_net_worth"),
  direNetWorth: integer("dire_net_worth"),
  // Validated, public presentation fields from Steam; never a raw provider response.
  presentationJson: text("presentation_json"),
}, (table) => [primaryKey({ columns: [table.steamMatchId, table.acquiredAt] })]);

export const esportsPlayerSnapshots = sqliteTable("esports_player_snapshots", {
  steamMatchId: text("steam_match_id").notNull(),
  acquiredAt: text("acquired_at").notNull(),
  side: text("side").notNull().$type<"radiant" | "dire">(),
  playerSlot: integer("player_slot").notNull(),
  heroId: integer("hero_id"),
  kills: integer("kills"), deaths: integer("deaths"), assists: integer("assists"),
  lastHits: integer("last_hits"), denies: integer("denies"), level: integer("level"),
  goldPerMin: integer("gold_per_min"), xpPerMin: integer("xp_per_min"), netWorth: integer("net_worth"), gold: integer("gold"),
}, (table) => [primaryKey({ columns: [table.steamMatchId, table.acquiredAt, table.side, table.playerSlot] })]);
