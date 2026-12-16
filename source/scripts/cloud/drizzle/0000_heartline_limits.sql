CREATE TABLE `hl_receipts` (
	`slot` text PRIMARY KEY NOT NULL,
	`digest` text NOT NULL,
	`ciphertext` text,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `hl_receipts_exp` ON `hl_receipts` (`expires`);--> statement-breakpoint
CREATE TABLE `hl_usage` (
	`scope` text PRIMARY KEY NOT NULL,
	`n` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `hl_usage_exp` ON `hl_usage` (`expires`);