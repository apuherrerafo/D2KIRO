CREATE TABLE `identity_members` (
  `id` text PRIMARY KEY NOT NULL,
  `email` text NOT NULL UNIQUE,
  `status` text NOT NULL,
  `created_at` integer NOT NULL,
  `activated_at` integer,
  `steam_account_id` integer UNIQUE REFERENCES `accounts`(`steam_account_id`),
  `unsubscribed_at` integer,
  `purge_after` integer
);
--> statement-breakpoint
CREATE TABLE `identity_tokens` (
  `hash` text PRIMARY KEY NOT NULL,
  `member_id` text NOT NULL REFERENCES `identity_members`(`id`),
  `purpose` text NOT NULL,
  `expires_at` integer NOT NULL,
  `used_at` integer,
  `revoked_at` integer,
  `created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `draft_invitations` (
  `id` text PRIMARY KEY NOT NULL,
  `member_id` text NOT NULL REFERENCES `identity_members`(`id`),
  `token_hash` text NOT NULL UNIQUE,
  `created_at` integer NOT NULL,
  `expires_at` integer NOT NULL,
  `used_at` integer,
  `revoked_at` integer
);
--> statement-breakpoint
CREATE TABLE `draft_access_grants` (
  `member_id` text PRIMARY KEY NOT NULL REFERENCES `identity_members`(`id`),
  `invitation_id` text NOT NULL UNIQUE REFERENCES `draft_invitations`(`id`),
  `granted_at` integer NOT NULL,
  `revoked_at` integer
);
