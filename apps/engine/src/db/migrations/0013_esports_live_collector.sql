CREATE TABLE `esports_matches` (
	`steam_match_id` text PRIMARY KEY NOT NULL,
	`league_id` integer NOT NULL,
	`first_observed_at` text NOT NULL,
	`last_observed_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `esports_snapshots` (
	`steam_match_id` text NOT NULL,
	`acquired_at` text NOT NULL,
	`game_time_seconds` real,
	`radiant_score` integer,
	`dire_score` integer,
	`radiant_net_worth` integer,
	`dire_net_worth` integer,
	PRIMARY KEY(`steam_match_id`, `acquired_at`),
	FOREIGN KEY (`steam_match_id`) REFERENCES `esports_matches`(`steam_match_id`)
);
--> statement-breakpoint
CREATE TABLE `esports_player_snapshots` (
	`steam_match_id` text NOT NULL,
	`acquired_at` text NOT NULL,
	`side` text NOT NULL,
	`player_slot` integer NOT NULL,
	`hero_id` integer,
	`kills` integer, `deaths` integer, `assists` integer, `last_hits` integer, `denies` integer, `level` integer,
	`gold_per_min` integer, `xp_per_min` integer, `net_worth` integer, `gold` integer,
	PRIMARY KEY(`steam_match_id`, `acquired_at`, `side`, `player_slot`)
);
